/**
 * Auth API — supertest suite
 * Covers: register, duplicate, weak password, login, GET /auth/me,
 * refresh rotation, logout revocation, protected route without token.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { prisma } from '../database/prisma.js';

const app = createApp();

afterAll(() => prisma.$disconnect());

const baseUser = {
  fullName: 'Alice Smith',
  username: 'alice_test',
  email: 'alice@example.com',
  password: 'Password1',
  confirmPassword: 'Password1',
  acceptTerms: true,
};

function getCookie(res: request.Response, name: string): string | undefined {
  const headers = res.headers['set-cookie'] as string[] | string | undefined;
  const list = Array.isArray(headers) ? headers : headers ? [headers] : [];
  const match = list.find((c) => c.startsWith(`${name}=`));
  return match?.split(';')[0]?.slice(name.length + 1);
}

describe('POST /api/v1/auth/register', () => {
  it('registers a new user and returns 201 with user, sets cookies', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(baseUser);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.username).toBe('alice_test');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.email).toBeDefined(); // returned in registration response
    expect(getCookie(res, 'vh_access')).toBeTruthy();
    expect(getCookie(res, 'vh_refresh')).toBeTruthy();
  });

  it('returns 409 on duplicate username', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...baseUser, email: 'alice2@example.com' });
    expect(res.status).toBe(409);
  });

  it('returns 409 on duplicate email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...baseUser, username: 'alice_test2' });
    expect(res.status).toBe(409);
  });

  it('returns 400 on weak password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...baseUser, username: 'weakpw', email: 'weak@example.com', password: 'short', confirmPassword: 'short' });
    expect(res.status).toBe(400);
  });

  it('returns 400 when passwords do not match', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...baseUser, username: 'mismatch', email: 'm@example.com', confirmPassword: 'Password2' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/auth/login', () => {
  it('logs in with email and returns user, sets cookies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice@example.com', password: 'Password1' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.username).toBe('alice_test');
    expect(getCookie(res, 'vh_access')).toBeTruthy();
  });

  it('logs in with username', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice_test', password: 'Password1' });
    expect(res.status).toBe(200);
  });

  it('returns 401 on wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice@example.com', password: 'WrongPass1' });
    expect(res.status).toBe(401);
  });

  it('returns 401 on unknown user', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'nobody@example.com', password: 'Password1' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/auth/me', () => {
  it('returns authenticated user', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice_test', password: 'Password1' });
    const accessToken = getCookie(loginRes, 'vh_access')!;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', [`vh_access=${accessToken}`]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.username).toBe('alice_test');
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
    expect(meRes.body.data.user.email).toBeDefined();
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/users/:username', () => {
  it('returns public profile without email or passwordHash', async () => {
    const res = await request(app).get('/api/v1/users/alice_test');
    expect(res.status).toBe(200);
    const user = res.body.data.user;
    expect(user.username).toBe('alice_test');
    expect(user.email).toBeUndefined();
    expect(user.passwordHash).toBeUndefined();
  });
});

describe('Refresh token rotation and logout', () => {
  it('rotates the refresh token on POST /auth/refresh', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice_test', password: 'Password1' });
    const oldRefresh = getCookie(loginRes, 'vh_refresh')!;
    expect(oldRefresh).toBeTruthy();

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`vh_refresh=${oldRefresh}`]);
    expect(refreshRes.status).toBe(200);
    const newRefresh = getCookie(refreshRes, 'vh_refresh');
    expect(newRefresh).toBeTruthy();
    expect(newRefresh).not.toBe(oldRefresh);

    // Old token is now invalid
    const retryRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`vh_refresh=${oldRefresh}`]);
    expect(retryRes.status).toBe(401);
  });

  it('logout invalidates the refresh token', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'alice_test', password: 'Password1' });
    const accessToken = getCookie(loginRes, 'vh_access')!;
    const refreshToken = getCookie(loginRes, 'vh_refresh')!;

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', [`vh_access=${accessToken}`, `vh_refresh=${refreshToken}`]);
    expect(logoutRes.status).toBe(200);

    // Refresh should now fail
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [`vh_refresh=${refreshToken}`]);
    expect(refreshRes.status).toBe(401);
  });
});

describe('register -> login -> GET /auth/me flow', () => {
  it('complete auth flow works', async () => {
    // Register
    const regRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Bob Jones',
      username: 'bob_flow',
      email: 'bob@flow.com',
      password: 'SecurePass1',
      confirmPassword: 'SecurePass1',
      acceptTerms: true,
    });
    expect(regRes.status).toBe(201);

    // Login
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'bob@flow.com', password: 'SecurePass1' });
    expect(loginRes.status).toBe(200);
    const token = getCookie(loginRes, 'vh_access')!;

    // Get me
    const meRes = await request(app).get('/api/v1/auth/me').set('Cookie', [`vh_access=${token}`]);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.username).toBe('bob_flow');
  });
});
