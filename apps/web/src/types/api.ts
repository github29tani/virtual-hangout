export interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: { code: string; message: string; details?: Array<{ path: string; message: string }> };
}

export interface User {
  id: string;
  username: string;
  displayName: string;
  avatar: string | null;
  role: 'USER' | 'MODERATOR' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'BANNED';
  email?: string; // only in auth responses
  createdAt: string;
  lastSeenAt: string;
  profile?: {
    bio: string | null;
    status: string | null;
    visibility: string;
  };
  settings?: {
    theme: string;
    privacy: string;
    notificationPreferences: Record<string, boolean>;
  };
}
