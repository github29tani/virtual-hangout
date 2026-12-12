/**
 * Social API — friends, DMs, notifications, reports, blocks.
 */
import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { prisma } from '../database/prisma.js';

const app = createApp();
afterAll(() => prisma.$disconnect());

function getCookie(res: request.Response, name: string): string | undefined {
  const headers = res.headers['set-cookie'] as string[] | string | undefined;
  const list = Array.isArray(headers) ? headers : headers ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  return match?.split(';')[0]?.slice(name.length + 1);
}

let counter = 0;
async function registerAndLogin(tag: string) {
  counter += 1;
  const suffix = `${tag}${counter}`;
  const username = `soc_${suffix}`;
  const email = `${suffix}@social.test`;
  await request(app).post('/api/v1/auth/register').send({
    fullName: `Soc ${suffix}`,
    username,
    email,
    password: 'Password1',
    confirmPassword: 'Password1',
    acceptTerms: true,
  });
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ identifier: email, password: 'Password1' });
  const token = getCookie(loginRes, 'vh_access')!;
  return { token, userId: loginRes.body.data.user.id as string, username };
}

const auth = (t: string) => [`vh_access=${t}`];

describe('Friends', () => {
  it('sends, accepts, and lists friends', async () => {
    const a = await registerAndLogin('fa');
    const b = await registerAndLogin('fb');

    const send = await request(app)
      .post('/api/v1/friends/requests')
      .set('Cookie', auth(a.token))
      .send({ receiverId: b.userId });
    expect(send.status).toBe(200);
    const requestId = send.body.data.id;

    const pending = await request(app).get('/api/v1/friends/requests').set('Cookie', auth(b.token));
    expect(pending.body.data.length).toBe(1);

    const accept = await request(app)
      .patch(`/api/v1/friends/requests/${requestId}`)
      .set('Cookie', auth(b.token))
      .send({ accept: true });
    expect(accept.status).toBe(200);

    const friendsA = await request(app).get('/api/v1/friends').set('Cookie', auth(a.token));
    expect(friendsA.body.data.length).toBe(1);
    expect(friendsA.body.data[0].friend.username).toBe(b.username);
  });

  it('blocks friend requests after blocking', async () => {
    const a = await registerAndLogin('ba');
    const b = await registerAndLogin('bb');

    await request(app).post(`/api/v1/users/${b.userId}/block`).set('Cookie', auth(a.token));
    const res = await request(app)
      .post('/api/v1/friends/requests')
      .set('Cookie', auth(b.token))
      .send({ receiverId: a.userId });
    expect(res.status).toBe(400);

    await request(app).delete(`/api/v1/users/${b.userId}/block`).set('Cookie', auth(a.token));
    const res2 = await request(app)
      .post('/api/v1/friends/requests')
      .set('Cookie', auth(b.token))
      .send({ receiverId: a.userId });
    expect(res2.status).toBe(200);
  });
});

describe('Direct messages', () => {
  it('creates a conversation, sends DMs, tracks unread, marks read', async () => {
    const a = await registerAndLogin('da');
    const b = await registerAndLogin('db');

    const conv = await request(app)
      .post('/api/v1/conversations')
      .set('Cookie', auth(a.token))
      .send({ userId: b.userId });
    expect(conv.status).toBe(200);
    const convId = conv.body.data.id;

    const msg = await request(app)
      .post(`/api/v1/conversations/${convId}/messages`)
      .set('Cookie', auth(a.token))
      .send({ content: 'hello there' });
    expect(msg.status).toBe(200);
    expect(msg.body.data.content).toBe('hello there');

    // B sees 1 unread
    const convsB = await request(app).get('/api/v1/conversations').set('Cookie', auth(b.token));
    const bConv = convsB.body.data.find((c: any) => c.id === convId);
    expect(bConv.unreadCount).toBe(1);

    // B reads
    await request(app).post(`/api/v1/conversations/${convId}/read`).set('Cookie', auth(b.token));
    const convsB2 = await request(app).get('/api/v1/conversations').set('Cookie', auth(b.token));
    expect(convsB2.body.data.find((c: any) => c.id === convId).unreadCount).toBe(0);

    // Non-member cannot read messages
    const c = await registerAndLogin('dc');
    const denied = await request(app)
      .get(`/api/v1/conversations/${convId}/messages`)
      .set('Cookie', auth(c.token));
    expect(denied.status).toBe(403);
  });

  it('blocks DM creation between blocked users', async () => {
    const a = await registerAndLogin('bma');
    const b = await registerAndLogin('bmb');
    await request(app).post(`/api/v1/users/${b.userId}/block`).set('Cookie', auth(a.token));

    const res = await request(app)
      .post('/api/v1/conversations')
      .set('Cookie', auth(b.token))
      .send({ userId: a.userId });
    expect(res.status).toBe(400);
  });
});

describe('Notifications & reports', () => {
  it('creates a notification on friend request and supports read/delete', async () => {
    const a = await registerAndLogin('na');
    const b = await registerAndLogin('nb');

    await request(app).post('/api/v1/friends/requests').set('Cookie', auth(a.token)).send({ receiverId: b.userId });

    const notifs = await request(app).get('/api/v1/notifications').set('Cookie', auth(b.token));
    expect(notifs.body.data.length).toBeGreaterThanOrEqual(1);
    const n = notifs.body.data[0];

    await request(app).patch(`/api/v1/notifications/${n.id}/read`).set('Cookie', auth(b.token));
    const after = await request(app).get('/api/v1/notifications').set('Cookie', auth(b.token));
    expect(after.body.data.find((x: any) => x.id === n.id).readAt).not.toBeNull();

    await request(app).delete(`/api/v1/notifications/${n.id}`).set('Cookie', auth(b.token));
    const gone = await request(app).get('/api/v1/notifications').set('Cookie', auth(b.token));
    expect(gone.body.data.find((x: any) => x.id === n.id)).toBeUndefined();
  });

  it('creates a user report', async () => {
    const a = await registerAndLogin('ra');
    const b = await registerAndLogin('rb');
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Cookie', auth(a.token))
      .send({ reportedUserId: b.userId, reason: 'spam', description: 'test report' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PENDING');
  });
});
