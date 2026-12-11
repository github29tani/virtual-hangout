import type { ApiResponse, User } from '../types/api.ts';

const BASE_URL = '/api/v1';

class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });

  const json = (await res.json()) as ApiResponse<T> | { success: false; error: { code: string; message: string } };

  if (!json.success) {
    throw new ApiError(res.status, json.error.code, json.error.message);
  }

  return (json as ApiResponse<T>).data;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

// Auth
export async function register(payload: {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}): Promise<{ user: User }> {
  return api.post('/auth/register', payload);
}

export async function login(payload: { identifier: string; password: string }): Promise<{ user: User }> {
  return api.post('/auth/login', payload);
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

export async function refresh(): Promise<{ user: User }> {
  return api.post('/auth/refresh');
}

export async function getMe(): Promise<{ user: User }> {
  return api.get('/auth/me');
}

export async function forgotPassword(email: string): Promise<{ message: string; devMode?: boolean; resetToken?: string }> {
  return api.post('/auth/forgot-password', { email });
}

export async function resetPassword(payload: { token: string; password: string; confirmPassword: string }): Promise<{ message: string }> {
  return api.post('/auth/reset-password', payload);
}

// Users
export async function getProfile(username: string): Promise<{ user: User }> {
  return api.get(`/users/${username}`);
}

export async function updateProfile(data: Record<string, unknown>): Promise<{ user: User }> {
  return api.patch('/users/me', data);
}

export async function searchUsers(q: string): Promise<{ users: User[] }> {
  return api.get(`/users/search?q=${encodeURIComponent(q)}`);
}
