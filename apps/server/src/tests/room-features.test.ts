/**
 * Room features — chat, playback control, queue votes, polls, moderation.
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
  const email = `${suffix}@feat.test`;
  await request(app).post('/api/v1/auth/register').send({
    fullName: `Feat ${suffix}`,
    username: `feat_${suffix}`,
    email,
    password: 'Password1',
    confirmPassword: 'Password1',
    acceptTerms: true,
  });
  const loginRes = await request(app).post('/api/v1/auth/login').send({ identifier: email, password: 'Password1' });
  return { token: getCookie(loginRes, 'vh_access')!, userId: loginRes.body.data.user.id as string };
}

const auth = (t: string) => [`vh_access=${t}`];

async function createRoomWithMember() {
  const host = await registerAndLogin('h');
  const member = await registerAndLogin('m');
  const roomRes = await request(app)
    .post('/api/v1/rooms')
    .set('Cookie', auth(host.token))
    .send({ name: 'Feature Room', type: 'WATCH_PARTY', visibility: 'PUBLIC' });
  const roomId = roomRes.body.data.room.id as string;
  await request(app).post(`/api/v1/rooms/${roomId}/join`).set('Cookie', auth(member.token));
  return { host, member, roomId };
}

describe('Chat', () => {
  it('sends and lists messages', async () => {
    const { host, roomId } = await createRoomWithMember();
    const send = await request(app)
      .post(`/api/v1/rooms/${roomId}/messages`)
      .set('Cookie', auth(host.token))
      .send({ content: 'Hello room!' });
    expect(send.status).toBe(200);

    const list = await request(app).get(`/api/v1/rooms/${roomId}/messages`).set('Cookie', auth(host.token));
    expect(list.body.data.length).toBe(1);
    expect(list.body.data[0].content).toBe('Hello room!');
  });

  it('rejects messages when chat is disabled', async () => {
    const { host, member, roomId } = await createRoomWithMember();
    const upd = await request(app)
      .patch(`/api/v1/rooms/${roomId}`)
      .set('Cookie', auth(host.token))
      .send({ chatEnabled: false });
    expect(upd.status).toBe(200);

    const res = await request(app)
      .post(`/api/v1/rooms/${roomId}/messages`)
      .set('Cookie', auth(member.token))
      .send({ content: 'should fail' });
    expect(res.status).toBe(403);
  });
});

describe('Playback', () => {
  it('host can update playback; regular member cannot', async () => {
    const { host, member, roomId } = await createRoomWithMember();

    const hostUpd = await request(app)
      .patch(`/api/v1/rooms/${roomId}/playback`)
      .set('Cookie', auth(host.token))
      .send({ mediaUrl: 'https://youtu.be/abc12345678', mediaType: 'VIDEO', isPlaying: true });
    expect(hostUpd.status).toBe(200);
    expect(hostUpd.body.data.isPlaying).toBe(true);

    const memberUpd = await request(app)
      .patch(`/api/v1/rooms/${roomId}/playback`)
      .set('Cookie', auth(member.token))
      .send({ isPlaying: false });
    expect(memberUpd.status).toBe(403);
  });
});

describe('Queue', () => {
  it('adds items and toggles votes per user', async () => {
    const { host, member, roomId } = await createRoomWithMember();

    const add = await request(app)
      .post(`/api/v1/rooms/${roomId}/queue`)
      .set('Cookie', auth(host.token))
      .send({ mediaUrl: 'https://example.com/v.mp4', mediaType: 'VIDEO', title: 'Vid' });
    expect(add.status).toBe(200);
    const itemId = add.body.data.id;

    // Host votes once -> 1, votes again -> 0 (toggle)
    const v1 = await request(app).post(`/api/v1/rooms/${roomId}/queue/${itemId}/vote`).set('Cookie', auth(host.token));
    let q = await request(app).get(`/api/v1/rooms/${roomId}/queue`).set('Cookie', auth(host.token));
    expect(q.body.data[0].votes).toBe(1);
    await request(app).post(`/api/v1/rooms/${roomId}/queue/${itemId}/vote`).set('Cookie', auth(host.token));
    q = await request(app).get(`/api/v1/rooms/${roomId}/queue`).set('Cookie', auth(host.token));
    expect(q.body.data[0].votes).toBe(0);

    // Member vote counts separately
    await request(app).post(`/api/v1/rooms/${roomId}/queue/${itemId}/vote`).set('Cookie', auth(member.token));
    q = await request(app).get(`/api/v1/rooms/${roomId}/queue`).set('Cookie', auth(host.token));
    expect(q.body.data[0].votes).toBe(1);
  });
});

describe('Polls', () => {
  it('creates, votes, and closes a poll', async () => {
    const { host, member, roomId } = await createRoomWithMember();

    const create = await request(app)
      .post(`/api/v1/rooms/${roomId}/polls`)
      .set('Cookie', auth(host.token))
      .send({ question: 'Best color?', options: ['Red', 'Blue'] });
    expect(create.status).toBe(201);
    const poll = create.body.data;
    const optId = poll.options[0].id;

    const vote = await request(app)
      .post(`/api/v1/rooms/${roomId}/polls/${poll.id}/vote`)
      .set('Cookie', auth(member.token))
      .send({ optionId: optId });
    expect(vote.status).toBe(200);
    expect(vote.body.data.totalVotes).toBe(1);

    // Member cannot close
    const memberClose = await request(app)
      .post(`/api/v1/rooms/${roomId}/polls/${poll.id}/close`)
      .set('Cookie', auth(member.token));
    expect(memberClose.status).toBe(403);

    const hostClose = await request(app)
      .post(`/api/v1/rooms/${roomId}/polls/${poll.id}/close`)
      .set('Cookie', auth(host.token));
    expect(hostClose.status).toBe(200);
    expect(hostClose.body.data.status).toBe('CLOSED');

    // Voting on closed poll fails
    const lateVote = await request(app)
      .post(`/api/v1/rooms/${roomId}/polls/${poll.id}/vote`)
      .set('Cookie', auth(host.token))
      .send({ optionId: optId });
    expect(lateVote.status).toBe(400);
  });
});

describe('Moderation', () => {
  it('member cannot moderate; host can mute and remove', async () => {
    const { host, member, roomId } = await createRoomWithMember();
    const third = await registerAndLogin('t');
    await request(app).post(`/api/v1/rooms/${roomId}/join`).set('Cookie', auth(third.token));

    // Regular member cannot moderate
    const denied = await request(app)
      .post(`/api/v1/rooms/${roomId}/members/${third.userId}/moderate`)
      .set('Cookie', auth(member.token))
      .send({ action: 'MUTE' });
    expect(denied.status).toBe(403);

    // Host mutes
    const mute = await request(app)
      .post(`/api/v1/rooms/${roomId}/members/${third.userId}/moderate`)
      .set('Cookie', auth(host.token))
      .send({ action: 'MUTE', reason: 'test' });
    expect(mute.status).toBe(200);

    const members = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: third.userId } },
    });
    expect(members?.mutedUntil).not.toBeNull();

    // Host removes
    const remove = await request(app)
      .post(`/api/v1/rooms/${roomId}/members/${third.userId}/moderate`)
      .set('Cookie', auth(host.token))
      .send({ action: 'REMOVE' });
    expect(remove.status).toBe(200);

    const after = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: third.userId } },
    });
    expect(after?.status).toBe('REMOVED');

    // Moderation was logged
    const logs = await prisma.moderationLog.count({ where: { targetId: third.userId } });
    expect(logs).toBeGreaterThanOrEqual(2);
  });
});
