/**
 * Game engine unit tests — session lifecycle, moves, permissions.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../database/prisma.js';
import { gameEngine } from '../services/gameEngine.js';
import { createRoom } from '../services/roomService.js';

let seq = 0;
async function makeUser(tag: string) {
  seq += 1;
  return prisma.user.create({
    data: {
      username: `g_${tag}${seq}`,
      email: `g_${tag}${seq}@test.dev`,
      passwordHash: 'x',
      displayName: `G ${tag}${seq}`,
    },
  });
}

async function makeRoomWith(hostId: string, memberIds: string[] = []) {
  const room = await createRoom(hostId, {
    name: 'Game Room',
    type: 'GAMING',
    visibility: 'PUBLIC',
  } as any);
  for (const uid of memberIds) {
    await prisma.roomMember.create({
      data: { roomId: room.id, userId: uid, role: 'MEMBER', status: 'ACTIVE' },
    });
  }
  return room;
}

describe('GameEngine', () => {
  let host: any, p2: any, room: any;

  beforeAll(async () => {
    host = await makeUser('host');
    p2 = await makeUser('p2');
    room = await makeRoomWith(host.id, [p2.id]);
  });
  afterAll(() => prisma.$disconnect());

  it('rejects non-members joining a game', async () => {
    const outsider = await makeUser('out');
    await expect(gameEngine.joinGame(room.id, outsider.id, 'TIC_TAC_TOE')).rejects.toThrow();
  });

  it('Tic-Tac-Toe: full game to a winner', async () => {
    const s1 = await gameEngine.joinGame(room.id, host.id, 'TIC_TAC_TOE');
    const s2 = await gameEngine.joinGame(room.id, p2.id, 'TIC_TAC_TOE');
    expect(s1.id).toBe(s2.id);

    // Non-host cannot start
    await expect(gameEngine.startGame(s1.id, p2.id)).rejects.toThrow();
    const started = await gameEngine.startGame(s1.id, host.id);
    expect(started.status).toBe('ACTIVE');

    // host is player index 0 (X), p2 index 1 (O)
    // X: 0, O: 3, X: 1, O: 4, X: 2 -> X wins top row
    const moves: Array<[string, number]> = [
      [host.id, 0], [p2.id, 3], [host.id, 1], [p2.id, 4], [host.id, 2],
    ];
    let last: any;
    for (const [uid, cell] of moves) {
      last = await gameEngine.makeMove(s1.id, uid, { cell });
    }
    expect(last.finished).toBe(true);
    expect(last.winner).toBe(host.id);
  });

  it('RPS: finishes after the round limit', async () => {
    const a = await makeUser('r1');
    const b = await makeUser('r2');
    const r = await makeRoomWith(a.id, [b.id]);
    const s = await gameEngine.joinGame(r.id, a.id, 'RPS');
    await gameEngine.joinGame(r.id, b.id, 'RPS');
    await gameEngine.startGame(s.id, a.id);

    let finished = false;
    for (let round = 0; round < 6 && !finished; round++) {
      await gameEngine.makeMove(s.id, a.id, { choice: 'rock' });
      const res = await gameEngine.makeMove(s.id, b.id, { choice: 'scissors' });
      finished = res.finished;
    }
    expect(finished).toBe(true);
    // a wins every round (rock beats scissors)
    expect((await prisma.gameSession.findUnique({ where: { id: s.id } }))?.status).toBe('FINISHED');
  });

  it('Trivia: non-host cannot advance; host can', async () => {
    const a = await makeUser('t1');
    const b = await makeUser('t2');
    const r = await makeRoomWith(a.id, [b.id]);
    const s = await gameEngine.joinGame(r.id, a.id, 'TRIVIA');
    await gameEngine.joinGame(r.id, b.id, 'TRIVIA');
    await gameEngine.startGame(s.id, a.id);

    // b cannot advance
    await expect(gameEngine.makeMove(s.id, b.id, { advanceQuestion: true })).rejects.toThrow();
    // host can advance
    const adv = await gameEngine.makeMove(s.id, a.id, { advanceQuestion: true });
    expect(adv.session.state.current).toBe(1);
    // state sent to clients must not contain answer keys
    expect(adv.session.state.questions[0].answer).toBeUndefined();
  });

  it('leaveGame removes the player', async () => {
    const a = await makeUser('l1');
    const b = await makeUser('l2');
    const r = await makeRoomWith(a.id, [b.id]);
    const s = await gameEngine.joinGame(r.id, a.id, 'WORD_GUESS');
    await gameEngine.joinGame(r.id, b.id, 'WORD_GUESS');

    const after = await gameEngine.leaveGame(s.id, b.id);
    expect(after?.players.length).toBe(1);
    expect(after?.players[0].userId).toBe(a.id);
  });
});
