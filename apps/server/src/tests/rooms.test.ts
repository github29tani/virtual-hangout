/**
 * Rooms API — supertest suite
 * Covers: create, join public/private, capacity, unauthorized access,
 * host permissions, invitations (expiry, max-uses), banned member, host transfer.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { prisma } from '../database/prisma.js';

const app = createApp();

afterAll(() => prisma.$disconnect());

// ─── Helper: register + login ──────────────────────────────────────────────

function getCookie(res: request.Response, name: string): string | undefined {
  const headers = res.headers['set-cookie'] as string[] | string | undefined;
  const list = Array.isArray(headers) ? headers : headers ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  return match?.split(';')[0]?.slice(name.length + 1);
}

async function registerAndLogin(suffix: string) {
  const username = `user_${suffix}`;
  const email = `${suffix}@rooms.test`;
  await request(app).post('/api/v1/auth/register').send({
    fullName: `User ${suffix}`,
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
  const userId: string = loginRes.body.data.user.id;
  return { token, userId, username };
}

function auth(token: string) {
  return [`vh_access=${token}`];
}

// ─── Room creation ─────────────────────────────────────────────────────────

describe('POST /api/v1/rooms', () => {
  it('creates a public room and returns it', async () => {
    const { token } = await registerAndLogin('host1');
    const res = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(token))
      .send({ name: 'Public Room', type: 'HANGOUT', visibility: 'PUBLIC' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.room.name).toBe('Public Room');
    expect(res.body.data.room.passwordHash).toBeUndefined();
    expect(res.body.data.room.hasPassword).toBe(false);
  });

  it('creates a private password-protected room', async () => {
    const { token } = await registerAndLogin('host2');
    const res = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(token))
      .send({ name: 'Private Room', visibility: 'PRIVATE', password: 'secret1234' });

    expect(res.status).toBe(201);
    expect(res.body.data.room.hasPassword).toBe(true);
    // passwordHash must never be returned
    expect(res.body.data.room.passwordHash).toBeUndefined();
  });

  it('returns 400 for missing name', async () => {
    const { token } = await registerAndLogin('host3');
    const res = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(token))
      .send({ type: 'HANGOUT' });
    expect(res.status).toBe(400);
  });

  it('returns 401 for unauthenticated', async () => {
    const res = await request(app)
      .post('/api/v1/rooms')
      .send({ name: 'NoAuth Room' });
    expect(res.status).toBe(401);
  });
});

// ─── Join public room ──────────────────────────────────────────────────────

describe('POST /api/v1/rooms/:roomId/join', () => {
  it('allows a second user to join a public room', async () => {
    const { token: hostToken } = await registerAndLogin('joinhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'JoinTest Room', visibility: 'PUBLIC' });
    const roomId: string = createRes.body.data.room.id;

    const { token: guestToken } = await registerAndLogin('joinuser1');
    const joinRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({});

    expect(joinRes.status).toBe(200);
    expect(joinRes.body.data.member.role).toBe('MEMBER');
  });

  it('enforces capacity', async () => {
    const { token: hostToken } = await registerAndLogin('caphost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Cap Room', visibility: 'PUBLIC', maxParticipants: 2 });
    const roomId: string = createRes.body.data.room.id;

    // Host is already member (1). Add one more to fill capacity.
    const { token: t1 } = await registerAndLogin('capuser1a');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(t1))
      .send({});

    // Third user should be rejected
    const { token: t2 } = await registerAndLogin('capuser2a');
    const res = await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(t2))
      .send({});
    expect(res.status).toBe(400);
  });

  it('requires password for password-protected room', async () => {
    const { token: hostToken } = await registerAndLogin('pwhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'PW Room', visibility: 'PUBLIC', password: 'correctpw' });
    const roomId: string = createRes.body.data.room.id;

    const { token: guestToken } = await registerAndLogin('pwguest1');

    // No password
    const noPasswordRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({});
    expect(noPasswordRes.status).toBe(400);

    // Wrong password
    const wrongPwRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({ password: 'wrongpw' });
    expect(wrongPwRes.status).toBe(400);

    // Correct password
    const correctRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({ password: 'correctpw' });
    expect(correctRes.status).toBe(200);
  });
});

// ─── Private room access ───────────────────────────────────────────────────

describe('Private room discovery', () => {
  it('private rooms do not appear in public listing', async () => {
    const { token: hostToken } = await registerAndLogin('privhost1');
    await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Secret Room', visibility: 'PRIVATE' });

    const { token: outsiderToken } = await registerAndLogin('outsider1');
    const listRes = await request(app)
      .get('/api/v1/rooms')
      .set('Cookie', auth(outsiderToken));

    const names = listRes.body.data.rooms.map((r: { name: string }) => r.name);
    expect(names).not.toContain('Secret Room');
  });

  it('GET private room by id denied for non-members', async () => {
    const { token: hostToken } = await registerAndLogin('privhost2');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Priv2', visibility: 'PRIVATE' });
    const roomId: string = createRes.body.data.room.id;

    const { token: outsiderToken } = await registerAndLogin('outsider2');
    const getRes = await request(app)
      .get(`/api/v1/rooms/${roomId}`)
      .set('Cookie', auth(outsiderToken));
    expect(getRes.status).toBe(403);
  });
});

// ─── Authorization: non-host cannot modify or close ───────────────────────

describe('Host-only operations', () => {
  it('non-host PATCH returns 403', async () => {
    const { token: hostToken } = await registerAndLogin('authhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Auth Room', visibility: 'PUBLIC' });
    const roomId: string = createRes.body.data.room.id;

    const { token: guestToken } = await registerAndLogin('authguest1');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({});

    const patchRes = await request(app)
      .patch(`/api/v1/rooms/${roomId}`)
      .set('Cookie', auth(guestToken))
      .send({ name: 'Hacked Name' });
    expect(patchRes.status).toBe(403);
  });

  it('non-host DELETE returns 403', async () => {
    const { token: hostToken } = await registerAndLogin('authhost2');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Auth Room 2', visibility: 'PUBLIC' });
    const roomId: string = createRes.body.data.room.id;

    const { token: guestToken } = await registerAndLogin('authguest2');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({});

    const deleteRes = await request(app)
      .delete(`/api/v1/rooms/${roomId}`)
      .set('Cookie', auth(guestToken));
    expect(deleteRes.status).toBe(403);
  });
});

// ─── Host transfer ─────────────────────────────────────────────────────────

describe('Host transfer', () => {
  it('host can transfer to another member', async () => {
    const { token: hostToken, userId: hostId } = await registerAndLogin('tfhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Transfer Room', visibility: 'PUBLIC' });
    const roomId: string = createRes.body.data.room.id;

    const { token: newHostToken, userId: newHostId } = await registerAndLogin('tfnew1');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(newHostToken))
      .send({});

    const transferRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/transfer-host`)
      .set('Cookie', auth(hostToken))
      .send({ userId: newHostId });
    expect(transferRes.status).toBe(200);

    // Verify new host
    const getRes = await request(app)
      .get(`/api/v1/rooms/${roomId}`)
      .set('Cookie', auth(newHostToken));
    expect(getRes.body.data.room.hostId).toBe(newHostId);
  });
});

// ─── Invitations ───────────────────────────────────────────────────────────

describe('Invitations', () => {
  it('creates invitation with code and allows joining by code', async () => {
    const { token: hostToken } = await registerAndLogin('invhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Invite Room', visibility: 'PRIVATE' });
    const roomId: string = createRes.body.data.room.id;

    const invRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/invitations`)
      .set('Cookie', auth(hostToken))
      .send({ expiresInHours: 24, maxUses: 5 });
    expect(invRes.status).toBe(201);
    const { code } = invRes.body.data.invitation;
    expect(typeof code).toBe('string');

    // Another user joins by code
    const { token: guestToken } = await registerAndLogin('invguest1');
    const joinRes = await request(app)
      .post('/api/v1/rooms/join-by-code')
      .set('Cookie', auth(guestToken))
      .send({ code });
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.data.room.id).toBe(roomId);
  });

  it('invitation maxUses is enforced', async () => {
    const { token: hostToken } = await registerAndLogin('invhost2');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'MaxUse Room', visibility: 'PRIVATE', maxParticipants: 50 });
    const roomId: string = createRes.body.data.room.id;

    const invRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/invitations`)
      .set('Cookie', auth(hostToken))
      .send({ expiresInHours: 24, maxUses: 1 });
    const { code } = invRes.body.data.invitation;

    // First use — OK
    const { token: g1 } = await registerAndLogin('invguest2a');
    const r1 = await request(app)
      .post('/api/v1/rooms/join-by-code')
      .set('Cookie', auth(g1))
      .send({ code });
    expect(r1.status).toBe(200);

    // Second use — should fail
    const { token: g2 } = await registerAndLogin('invguest2b');
    const r2 = await request(app)
      .post('/api/v1/rooms/join-by-code')
      .set('Cookie', auth(g2))
      .send({ code });
    expect(r2.status).toBe(400);
  });

  it('expired invitation is rejected', async () => {
    const { token: hostToken } = await registerAndLogin('invhost3');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Expiry Room', visibility: 'PRIVATE' });
    const roomId: string = createRes.body.data.room.id;

    // Directly insert expired invitation
    const { prisma: p } = await import('../database/prisma.js');
    await p.roomInvitation.create({
      data: {
        roomId,
        code: 'EXPIRED1',
        createdBy: (await p.room.findUnique({ where: { id: roomId } }))!.hostId,
        expiresAt: new Date(Date.now() - 1000), // already expired
        maxUses: 10,
        uses: 0,
      },
    });

    const { token: guestToken } = await registerAndLogin('invguest3');
    const res = await request(app)
      .post('/api/v1/rooms/join-by-code')
      .set('Cookie', auth(guestToken))
      .send({ code: 'EXPIRED1' });
    expect(res.status).toBe(400);
  });

  it('banned member cannot rejoin via code', async () => {
    const { token: hostToken, userId: hostId } = await registerAndLogin('banhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Ban Room', visibility: 'PUBLIC', maxParticipants: 50 });
    const roomId: string = createRes.body.data.room.id;

    const { token: bannedToken, userId: bannedId } = await registerAndLogin('banned1');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(bannedToken))
      .send({});

    // Directly ban the user
    const { prisma: p } = await import('../database/prisma.js');
    await p.roomBan.create({
      data: { roomId, userId: bannedId, createdBy: hostId },
    });

    const invRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/invitations`)
      .set('Cookie', auth(hostToken))
      .send({ expiresInHours: 24, maxUses: 10 });
    const { code } = invRes.body.data.invitation;

    const rejoinRes = await request(app)
      .post('/api/v1/rooms/join-by-code')
      .set('Cookie', auth(bannedToken))
      .send({ code });
    expect(rejoinRes.status).toBe(403);
  });
});

// ─── Members endpoint ──────────────────────────────────────────────────────

describe('GET /api/v1/rooms/:roomId/members', () => {
  it('returns active members', async () => {
    const { token: hostToken } = await registerAndLogin('memhost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Members Room', visibility: 'PUBLIC' });
    const roomId: string = createRes.body.data.room.id;

    const { token: guestToken } = await registerAndLogin('memguest1');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({});

    const membersRes = await request(app)
      .get(`/api/v1/rooms/${roomId}/members`)
      .set('Cookie', auth(hostToken));

    expect(membersRes.status).toBe(200);
    expect(membersRes.body.data.members.length).toBe(2);
  });
});

// ─── Leave room ────────────────────────────────────────────────────────────

describe('POST /api/v1/rooms/:roomId/leave', () => {
  it('member can leave room', async () => {
    const { token: hostToken } = await registerAndLogin('leavehost1');
    const createRes = await request(app)
      .post('/api/v1/rooms')
      .set('Cookie', auth(hostToken))
      .send({ name: 'Leave Room', visibility: 'PUBLIC' });
    const roomId: string = createRes.body.data.room.id;

    const { token: guestToken } = await registerAndLogin('leaveguest1');
    await request(app)
      .post(`/api/v1/rooms/${roomId}/join`)
      .set('Cookie', auth(guestToken))
      .send({});

    const leaveRes = await request(app)
      .post(`/api/v1/rooms/${roomId}/leave`)
      .set('Cookie', auth(guestToken));
    expect(leaveRes.status).toBe(200);
  });
});
