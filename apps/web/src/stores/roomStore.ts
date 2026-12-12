import { create } from 'zustand';
import type { Room, RoomMember, RoomState } from '../types/api.ts';

interface RoomStoreState {
  currentRoom: Room | null;
  roomState: RoomState | null;
  members: RoomMember[];

  setCurrentRoom: (room: Room | null) => void;
  setRoomState: (state: RoomState) => void;
  setMembers: (members: RoomMember[]) => void;
  addMember: (user: RoomMember['user']) => void;
  removeMember: (userId: string) => void;
  updateHostId: (newHostId: string) => void;
  clearRoom: () => void;
}

export const useRoomStore = create<RoomStoreState>((set) => ({
  currentRoom: null,
  roomState: null,
  members: [],

  setCurrentRoom: (room) => set({ currentRoom: room }),
  setRoomState: (state) =>
    set({
      roomState: state,
      members: state.members,
    }),
  setMembers: (members) => set({ members }),
  addMember: (user) =>
    set((s) => {
      if (s.members.some((m) => m.userId === user.id)) return s;
      const newMember: RoomMember = {
        id: `temp-${user.id}`,
        userId: user.id,
        role: 'MEMBER',
        joinedAt: new Date().toISOString(),
        user,
      };
      return { members: [...s.members, newMember] };
    }),
  removeMember: (userId) =>
    set((s) => ({ members: s.members.filter((m) => m.userId !== userId) })),
  updateHostId: (newHostId) =>
    set((s) => ({
      currentRoom: s.currentRoom ? { ...s.currentRoom, hostId: newHostId } : null,
      roomState: s.roomState ? { ...s.roomState, hostId: newHostId } : null,
      members: s.members.map((m) => ({
        ...m,
        role: m.userId === newHostId ? 'HOST' : m.role === 'HOST' ? 'MEMBER' : m.role,
      })),
    })),
  clearRoom: () => set({ currentRoom: null, roomState: null, members: [] }),
}));
