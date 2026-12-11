/**
 * Users domain — supertest suite
 * Covers: PATCH /users/me, search, settings get/patch, password change,
 * account deletion.
 */
import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { prisma } from '../database/prisma.js';

const app = createApp();

afterAll(() => prisma.$disconnect());

function cookies(res: request.Response): string {
  const headers = res.headers['set-cookie'] as string[] | string | undefined;
  const list = Array.isArray(headers) ? headers : headers ? [headers] : [];
  return list.map((c) => c.split(';')[0]).join('; ');
}

async function createAndLogin(username: string, email: string): Promise<string> {
  await request(app).post('/api/v1/auth/register').send({
    fullName: 'Carol User',
    username,
    email,
    password: 'Password1',
    confirmPassword: 'Password1',
    acceptTerms: true,
  });
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ identifier: email, password: 'Password1' });
  return cookies(loginRes);
}

describe('PATCH /api/v1/users/me', () => {
  it('updates profile fields', async () => {
    const cookie = await createAndLogin('carol_test', 'carol@example.com');
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({ displayName: 'Carol T.', bio: 'I watch things.' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.displayName).toBe('Carol T.');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.email).toBe('carol@example.com');
  });

  it('rejects invalid payload with 400', async () => {
    const cookie = await createAndLogin('carol_bad', 'carolbad@example.com');
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({ visibility: 'NONSENSE' });
    expect(res.status).toBe(400);
  });

  it('requires auth (401 without cookie)', async () => {
    const res = await request(app).patch('/api/v1/users/me').send({ displayName: 'Xx' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/users/search', () => {
  it('finds users by username', async () => {
    const cookie = await createAndLogin('dave_search', 'dave@example.com');
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Erin User',
      username: 'erin_search',
      email: 'erin@example.com',
      password: 'Password1',
      confirmPassword: 'Password1',
      acceptTerms: true,
    });
    const res = await request(app).get('/api/v1/users/search?q=erin').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.users.some((u: { username: string }) => u.username === 'erin_search')).toBe(true);
  });

  it('never returns email', async () => {
    const cookie = await createAndLogin('frank_q', 'frank@example.com');
    const res = await request(app).get('/api/v1/users/search?q=erin').set('Cookie', cookie);
    for (const u of res.body.data.users) {
      expect(u.email).toBeUndefined();
      expect(u.passwordHash).toBeUndefined();
    }
  });

  it('requires auth', async () => {
    const res = await request(app).get('/api/v1/users/search?q=x');
    expect(res.status).toBe(401);
  });
});

describe('users/me/settings', () => {
  it('GET returns defaults, PATCH persists', async () => {
    const cookie = await createAndLogin('gina_set', 'gina@example.com');
    const getRes = await request(app).get('/api/v1/users/me/settings').set('Cookie', cookie);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.settings.theme).toBe('dark');

    const patchRes = await request(app)
      .patch('/api/v1/users/me/settings')
      .set('Cookie', cookie)
      .send({
        theme: 'light',
        notificationPreferences: {
          friendRequests: true,
          roomInvites: false,
          dms: true,
          mentions: true,
          moderation: true,
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.settings.theme).toBe('light');
    expect(patchRes.body.data.settings.notificationPreferences.roomInvites).toBe(false);

    const reGet = await request(app).get('/api/v1/users/me/settings').set('Cookie', cookie);
    expect(reGet.body.data.settings.theme).toBe('light');
  });
});

describe('password change', () => {
  it('changes password and revokes old sessions', async () => {
    const cookie = await createAndLogin('hank_pw', 'hank@example.com');
    const res = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'Password1', newPassword: 'NewPassword1', confirmPassword: 'NewPassword1' });
    expect(res.status).toBe(200);

    const loginOld = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'hank@example.com', password: 'Password1' });
    expect(loginOld.status).toBe(401);

    const loginNew = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'hank@example.com', password: 'NewPassword1' });
    expect(loginNew.status).toBe(200);
  });
});

describe('DELETE /api/v1/users/me', () => {
  it('deletes the account', async () => {
    const cookie = await createAndLogin('ivan_del', 'ivan@example.com');
    const res = await request(app).delete('/api/v1/users/me').set('Cookie', cookie);
    expect(res.status).toBe(200);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'ivan@example.com', password: 'Password1' });
    expect(loginRes.status).toBe(401);

    const profileRes = await request(app).get('/api/v1/users/ivan_del');
    expect(profileRes.status).toBe(404);
  });
});
