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

export type RoomType = 'WATCH_PARTY' | 'MUSIC' | 'HANGOUT' | 'GAMING' | 'SCREEN_SHARE';
export type RoomVisibility = 'PUBLIC' | 'PRIVATE';
export type RoomStatus = 'ACTIVE' | 'LOCKED' | 'CLOSED';
export type MemberRole = 'HOST' | 'MODERATOR' | 'MEMBER';

export interface Room {
  id: string;
  name: string;
  description: string | null;
  type: RoomType;
  visibility: RoomVisibility;
  hasPassword: boolean;
  hostId: string;
  host?: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
  maxParticipants: number;
  status: RoomStatus;
  chatEnabled: boolean;
  gamesEnabled: boolean;
  musicEnabled: boolean;
  screenShareEnabled: boolean;
  language: string;
  participantCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RoomMember {
  id: string;
  userId: string;
  role: MemberRole;
  joinedAt: string;
  user: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
}

export interface RoomInvitation {
  id: string;
  code: string;
  roomId: string;
  expiresAt: string;
  maxUses: number;
  uses: number;
  url: string;
}

export interface RoomState {
  roomId: string;
  name: string;
  type: RoomType;
  visibility: RoomVisibility;
  status: RoomStatus;
  hostId: string;
  maxParticipants: number;
  members: RoomMember[];
}

// ─── Social ───────────────────────────────────────────────────────────────────
export interface FriendEntry {
  id: string;
  friend: Pick<User, 'id' | 'username' | 'displayName' | 'avatar' | 'lastSeenAt'>;
  since: string;
}

export interface FriendRequest {
  id: string;
  status: string;
  createdAt: string;
  requester?: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
  receiver?: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
}

export interface Conversation {
  id: string;
  members: Array<{ user: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'> }>;
  lastMessage: DirectMessage | null;
  unreadCount: number;
  updatedAt: string;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
  sender?: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  relatedId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface UserBlock {
  id: string;
  blockedId: string;
  blocked: Pick<User, 'id' | 'username' | 'displayName' | 'avatar'>;
}

// ─── Polls ────────────────────────────────────────────────────────────────────
export interface PollOption {
  id: string;
  text: string;
  position: number;
  votes: number;
}

export interface Poll {
  id: string;
  roomId: string;
  question: string;
  status: 'OPEN' | 'CLOSED';
  createdBy: string;
  createdAt: string;
  options: PollOption[];
  totalVotes: number;
  myVoteOptionId: string | null;
}

// ─── Admin ────────────────────────────────────────────────────────────────────
export interface AdminStats {
  users: number;
  activeUsers: number;
  rooms: number;
  activeRooms: number;
  messages: number;
  pendingReports: number;
  suspended: number;
}

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  status: string;
  avatar: string | null;
  createdAt: string;
}

export interface AdminReport {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  notes: string | null;
  createdAt: string;
  reporter?: { id: string; username: string; displayName: string };
  reportedUser?: { id: string; username: string; displayName: string } | null;
}

export interface AuditLog {
  id: string;
  moderatorId: string;
  action: string;
  targetId: string | null;
  reason: string | null;
  createdAt: string;
  moderator?: { id: string; username: string; displayName: string };
}

export interface MyRoom {
  id: string;
  name: string;
  type: RoomType;
  status: RoomStatus;
  hostId: string;
  maxParticipants: number;
  memberCount: number;
  myRole: MemberRole;
  joinedAt: string;
}

