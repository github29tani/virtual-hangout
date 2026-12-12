import { prisma } from '../database/prisma.js';
import { roomService } from './roomService.js';
import { HttpError } from '../utils/httpError.js';

export type GameType = 'TIC_TAC_TOE' | 'CONNECT_FOUR' | 'RPS' | 'WORD_GUESS' | 'TRIVIA' | 'DRAWING';

export interface GameSession {
  id: string;
  roomId: string;
  gameType: GameType;
  status: 'WAITING' | 'ACTIVE' | 'FINISHED';
  state: any;
  players: Array<{ userId: string; score: number; displayName?: string }>;
  currentTurn?: string;
  winner?: string | null;
  updatedAt: Date;
}

const RPS_ROUNDS = 5;

// ─── Tic-Tac-Toe ─────────────────────────────────────────────────────────────
function initTTT() {
  return { board: Array(9).fill(null), currentPlayer: 0 };
}

function moveTTT(state: any, playerIndex: number, cell: number) {
  if (typeof cell !== 'number' || cell < 0 || cell > 8) throw new Error('Invalid cell');
  if (state.board[cell] !== null) throw new Error('Cell already taken');
  if (state.currentPlayer !== playerIndex) throw new Error('Not your turn');
  const mark = playerIndex === 0 ? 'X' : 'O';
  const board = [...state.board];
  board[cell] = mark;
  const winner = checkTTTWinner(board);
  const draw = !winner && board.every((c) => c !== null);
  return { board, currentPlayer: 1 - playerIndex, winner, draw };
}

function checkTTTWinner(board: Array<string | null>): string | null {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]!;
  }
  return null;
}

// ─── Connect Four ─────────────────────────────────────────────────────────────
function initC4() {
  return { board: Array(6).fill(null).map(() => Array(7).fill(null)), currentPlayer: 0 };
}

function moveC4(state: any, playerIndex: number, col: number) {
  if (typeof col !== 'number' || col < 0 || col > 6) throw new Error('Invalid column');
  if (state.currentPlayer !== playerIndex) throw new Error('Not your turn');
  const board = state.board.map((r: any[]) => [...r]);
  let row = -1;
  for (let r = 5; r >= 0; r--) {
    if (!board[r][col]) { row = r; break; }
  }
  if (row === -1) throw new Error('Column is full');
  const mark = playerIndex === 0 ? 'R' : 'Y';
  board[row][col] = mark;
  const winner = checkC4Winner(board);
  const draw = !winner && board[0].every((c: any) => c !== null);
  return { board, currentPlayer: 1 - playerIndex, winner, draw };
}

function checkC4Winner(board: Array<Array<string | null>>): string | null {
  const rows = board.length, cols = board[0].length;
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = board[r][c];
      if (!cell) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let i = 1; i < 4; i++) {
          const nr = r + dr * i, nc = c + dc * i;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || board[nr][nc] !== cell) break;
          count++;
        }
        if (count === 4) return cell;
      }
    }
  }
  return null;
}

// ─── Rock Paper Scissors ──────────────────────────────────────────────────────
function initRPS() {
  return {
    choices: {} as Record<string, string>,
    round: 1,
    roundsTotal: RPS_ROUNDS,
    scores: {} as Record<string, number>,
    lastRound: null as any,
  };
}

function moveRPS(state: any, userId: string, choice: string, playerIds: string[]) {
  if (!['rock','paper','scissors'].includes(choice)) throw new Error('Invalid choice');
  if (state.choices[userId]) throw new Error('Already chose this round');
  const choices = { ...state.choices, [userId]: choice };
  const remaining = playerIds.filter((id) => !choices[id]);
  if (remaining.length > 0) return { ...state, choices };

  // Everyone has chosen — resolve the round.
  const scores = { ...state.scores };
  const wins: Record<string, string> = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
  const results: Array<{ userId: string; choice: string; won: boolean }> = [];
  for (const p1 of playerIds) {
    let won = false;
    for (const p2 of playerIds) {
      if (p1 === p2) continue;
      if (choices[p1] === choices[p2]) continue;
      if (wins[choices[p1]] === choices[p2]) { won = true; break; }
    }
    // A choice only "wins" if it beats at least one opponent and loses to none.
    let loses = false;
    for (const p2 of playerIds) {
      if (p1 === p2 || choices[p1] === choices[p2]) continue;
      if (wins[choices[p2]] === choices[p1]) { loses = true; break; }
    }
    won = won && !loses;
    if (won) { scores[p1] = (scores[p1] || 0) + 1; }
    results.push({ userId: p1, choice: choices[p1], won });
  }

  const newRound = state.round + 1;
  const finished = newRound > state.roundsTotal;
  return {
    ...state,
    choices: {},
    round: newRound,
    scores,
    lastRound: { round: state.round, results },
  };
}

// ─── Word Guess ───────────────────────────────────────────────────────────────
const WORD_LIST = ['ELEPHANT', 'PYTHON', 'GUITAR', 'CASTLE', 'RAINBOW', 'JUNGLE', 'ROBOT', 'OCEAN', 'FIRE', 'MOUNTAIN'];

function initWordGuess() {
  const word = WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
  return { word, guessed: [] as string[], display: word.split('').map(() => '_'), lives: 6 };
}

function moveWordGuess(state: any, letter: string) {
  const l = String(letter ?? '').toUpperCase();
  if (!/^[A-Z]$/.test(l)) throw new Error('Invalid letter');
  if (state.guessed.includes(l)) throw new Error('Already guessed');
  const guessed = [...state.guessed, l];
  const display = state.word.split('').map((c: string) => guessed.includes(c) ? c : '_');
  const lives = state.word.includes(l) ? state.lives : state.lives - 1;
  const won = display.every((c: string) => c !== '_');
  const lost = lives <= 0;
  // Never leak the word while playing.
  return { guessed, display, lives, won, lost, revealWord: won || lost ? state.word : null };
}

// ─── Trivia ───────────────────────────────────────────────────────────────────
const TRIVIA_QUESTIONS = [
  { q: 'What is 2+2?', options: ['3','4','5','6'], answer: '4' },
  { q: 'Capital of France?', options: ['Berlin','Madrid','Paris','Rome'], answer: 'Paris' },
  { q: 'Largest planet?', options: ['Earth','Mars','Jupiter','Saturn'], answer: 'Jupiter' },
  { q: 'Speed of light (approx)?', options: ['300,000 km/s','150,000 km/s','1,000 km/s','3,000 km/s'], answer: '300,000 km/s' },
  { q: 'Who wrote Romeo and Juliet?', options: ['Dickens','Shakespeare','Hemingway','Orwell'], answer: 'Shakespeare' },
];

function initTrivia() {
  const questions = [...TRIVIA_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, 5);
  return {
    questions,
    current: 0,
    scores: {} as Record<string, number>,
    answers: {} as Record<string, string>,
    revealed: false,
    finished: false,
  };
}

function moveTrivia(state: any, userId: string, answer: string, opts: { advance: boolean; playerIds: string[]; isHost: boolean }) {
  if (state.finished) throw new Error('Game already finished');
  if (state.revealed) throw new Error('Question already revealed — wait for next question');

  const q = state.questions[state.current];
  if (!q) throw new Error('No more questions');
  if (state.answers[userId]) throw new Error('Already answered this question');
  if (!q.options.includes(answer)) throw new Error('Invalid answer');

  const scores = { ...state.scores };
  const correct = answer === q.answer;
  if (correct) scores[userId] = (scores[userId] || 0) + 1;

  const newState = { ...state, scores, answers: { ...state.answers, [userId]: answer } };

  if (opts.advance) {
    if (!opts.isHost) {
      const allAnswered = opts.playerIds.every((id) => newState.answers[id]);
      if (!allAnswered) throw new Error('Not everyone has answered yet');
    }
    return advanceTrivia(newState, q.answer);
  }
  return { ...newState, lastResult: { userId, correct } };
}

function advanceTrivia(state: any, revealedAnswer?: string) {
  const next = state.current + 1;
  if (next >= state.questions.length) {
    const entries = Object.entries(state.scores as Record<string, number>)
      .sort((a, b) => b[1] - a[1]);
    const top = entries[0];
    const tied = entries.length > 1 && entries[1][1] === top?.[1];
    return {
      ...state,
      current: next,
      answers: {},
      revealed: false,
      finished: true,
      winner: tied ? null : top?.[0] ?? null,
      lastRevealedAnswer: revealedAnswer ?? null,
    };
  }
  return {
    ...state,
    current: next,
    answers: {},
    revealed: false,
    finished: false,
    lastRevealedAnswer: revealedAnswer ?? null,
  };
}

// ─── Drawing & Guessing ───────────────────────────────────────────────────────
function initDrawing(players: string[]) {
  const word = WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
  return {
    word,
    drawer: players[0],
    strokes: [] as any[],
    guesses: [] as Array<{ userId: string; guess: string; correct: boolean }>,
    scores: {} as Record<string, number>,
    round: 1,
  };
}

function moveDrawing(state: any, userId: string, move: any) {
  if (!move || typeof move !== 'object') throw new Error('Invalid move');
  if (move.type === 'stroke' && userId === state.drawer) {
    if (!move.stroke || typeof move.stroke !== 'object') throw new Error('Invalid stroke');
    return { ...state, strokes: [...state.strokes.slice(-500), move.stroke] };
  }
  if (move.type === 'guess' && userId !== state.drawer) {
    const text = String(move.text ?? '').slice(0, 100);
    const correct = text.toUpperCase() === state.word.toUpperCase();
    const scores = { ...state.scores };
    if (correct) {
      scores[userId] = (scores[userId] || 0) + 1;
      scores[state.drawer] = (scores[state.drawer] || 0) + 1;
    }
    const guesses = [...state.guesses.slice(-100), { userId, guess: correct ? '*** Correct! ***' : text, correct }];
    return { ...state, scores, guesses };
  }
  return state;
}

// ─── Engine ──────────────────────────────────────────────────────────────────
class GameEngine {
  private async getSessionWithPlayers(sessionId: string) {
    return prisma.gameSession.findUnique({
      where: { id: sessionId },
      include: { players: { include: { user: { select: { displayName: true } } } }, room: true },
    });
  }

  private async assertRoomMember(roomId: string, userId: string) {
    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) throw HttpError.forbidden('You must be a room member to play');
  }

  async joinGame(roomId: string, userId: string, gameType: string): Promise<GameSession> {
    await this.assertRoomMember(roomId, userId);
    if (!['TIC_TAC_TOE','CONNECT_FOUR','RPS','WORD_GUESS','TRIVIA','DRAWING'].includes(gameType)) {
      throw HttpError.badRequest('Unknown game type');
    }

    // Find or create a WAITING session for this room+type
    let session = await prisma.gameSession.findFirst({
      where: { roomId, gameType, status: 'WAITING' },
      include: { players: { include: { user: { select: { displayName: true } } } } },
    });

    if (!session) {
      const initState = this.initState(gameType as GameType, [userId]);
      session = await prisma.gameSession.create({
        data: { roomId, gameType, status: 'WAITING', state: JSON.stringify(initState) },
        include: { players: { include: { user: { select: { displayName: true } } } } },
      });
    }

    const existing = session.players.find((p) => p.userId === userId);
    if (!existing) {
      await prisma.gamePlayer.create({ data: { gameSessionId: session.id, userId, score: 0 } });
      session = (await prisma.gameSession.findUnique({
        where: { id: session.id },
        include: { players: { include: { user: { select: { displayName: true } } } } },
      })) as any;
    }

    return this.formatSession(session!, userId);
  }

  async leaveGame(sessionId: string, userId: string): Promise<GameSession | null> {
    const session = await this.getSessionWithPlayers(sessionId);
    if (!session) throw HttpError.notFound('Session not found');
    const player = session.players.find((p) => p.userId === userId);
    if (!player) return this.formatSession(session, userId);

    await prisma.gamePlayer.delete({ where: { id: player.id } });

    const remaining = await this.getSessionWithPlayers(sessionId);
    if (!remaining) return null;

    // Nobody left — clean up a WAITING session; mark FINISHED otherwise.
    if (remaining.players.length === 0) {
      if (remaining.status === 'WAITING') {
        await prisma.gameSession.delete({ where: { id: sessionId } });
        return null;
      }
      await prisma.gameSession.update({ where: { id: sessionId }, data: { status: 'FINISHED' } });
      return this.formatSession((await this.getSessionWithPlayers(sessionId))!, userId);
    }

    if (remaining.status === 'ACTIVE' && remaining.players.length === 1) {
      // Solo player remaining — end the game, they win by default.
      await prisma.gameSession.update({ where: { id: sessionId }, data: { status: 'FINISHED' } });
    }

    return this.formatSession((await this.getSessionWithPlayers(sessionId))!, userId);
  }

  async startGame(sessionId: string, userId: string): Promise<GameSession> {
    const session = await this.getSessionWithPlayers(sessionId);
    if (!session) throw HttpError.notFound('Session not found');
    await this.assertRoomMember(session.roomId, userId);
    if (session.room.hostId !== userId) throw HttpError.forbidden('Only host can start the game');
    if (session.status !== 'WAITING') throw HttpError.badRequest('Game already started');
    if (session.players.length < 1) throw HttpError.badRequest('Need at least 1 player');

    const playerIds = session.players.map((p) => p.userId);
    const initState = this.initState(session.gameType as GameType, playerIds);

    const updated = await prisma.gameSession.update({
      where: { id: sessionId },
      data: { status: 'ACTIVE', state: JSON.stringify(initState) },
      include: { players: { include: { user: { select: { displayName: true } } } } },
    });
    return this.formatSession(updated, userId);
  }

  async makeMove(
    sessionId: string,
    userId: string,
    move: unknown,
  ): Promise<{ session: GameSession; finished: boolean; winner: string | null }> {
    const session = await this.getSessionWithPlayers(sessionId);
    if (!session) throw HttpError.notFound('Session not found');
    await this.assertRoomMember(session.roomId, userId);
    if (session.status !== 'ACTIVE') throw HttpError.badRequest('Game is not active');

    const players = session.players;
    const playerIndex = players.findIndex((p) => p.userId === userId);
    if (playerIndex === -1) throw HttpError.forbidden('You are not in this game');

    const state = JSON.parse(session.state as string);
    const isHost = session.room.hostId === userId;
    const playerIds = players.map((p) => p.userId);
    const moveObj = (move ?? {}) as Record<string, any>;

    const { newState, finished, winner } = this.applyMove(
      session.gameType as GameType,
      state,
      userId,
      playerIndex,
      moveObj,
      { playerIds, isHost },
    );

    if (finished && winner) {
      await prisma.gamePlayer.updateMany({
        where: { gameSessionId: sessionId, userId: winner },
        data: { score: { increment: 1 } },
      });
    }

    const updated = await prisma.gameSession.update({
      where: { id: sessionId },
      data: {
        state: JSON.stringify(newState),
        status: finished ? 'FINISHED' : 'ACTIVE',
      },
      include: { players: { include: { user: { select: { displayName: true } } } } },
    });

    return { session: this.formatSession(updated, userId), finished, winner };
  }

  async restartGame(sessionId: string, userId: string): Promise<GameSession> {
    const session = await this.getSessionWithPlayers(sessionId);
    if (!session) throw HttpError.notFound('Session not found');
    await this.assertRoomMember(session.roomId, userId);
    if (session.room.hostId !== userId) throw HttpError.forbidden('Only host can restart');
    if (session.players.length < 1) throw HttpError.badRequest('No players in session');

    const playerIds = session.players.map((p) => p.userId);
    const initState = this.initState(session.gameType as GameType, playerIds);

    const updated = await prisma.gameSession.update({
      where: { id: sessionId },
      data: { status: 'ACTIVE', state: JSON.stringify(initState) },
      include: { players: { include: { user: { select: { displayName: true } } } } },
    });
    return this.formatSession(updated, userId);
  }

  private initState(gameType: GameType, players: string[]): any {
    switch (gameType) {
      case 'TIC_TAC_TOE': return initTTT();
      case 'CONNECT_FOUR': return initC4();
      case 'RPS': return initRPS();
      case 'WORD_GUESS': return initWordGuess();
      case 'TRIVIA': return initTrivia();
      case 'DRAWING': return initDrawing(players);
      default: return {};
    }
  }

  private applyMove(
    gameType: GameType,
    state: any,
    userId: string,
    playerIndex: number,
    move: Record<string, any>,
    ctx: { playerIds: string[]; isHost: boolean },
  ): { newState: any; finished: boolean; winner: string | null } {
    switch (gameType) {
      case 'TIC_TAC_TOE': {
        const newState = moveTTT(state, playerIndex, move.cell);
        const finished = !!(newState.winner || newState.draw);
        return { newState, finished, winner: newState.winner ? userId : null };
      }
      case 'CONNECT_FOUR': {
        const newState = moveC4(state, playerIndex, move.col);
        const finished = !!(newState.winner || newState.draw);
        return { newState, finished, winner: newState.winner ? userId : null };
      }
      case 'RPS': {
        const newState = moveRPS(state, userId, move.choice, ctx.playerIds);
        const finished = newState.round > newState.roundsTotal;
        let winner: string | null = null;
        if (finished) {
          const entries = Object.entries(newState.scores as Record<string, number>).sort((a, b) => b[1] - a[1]);
          const top = entries[0];
          const tied = entries.length > 1 && entries[1]?.[1] === top?.[1];
          winner = tied ? null : top?.[0] ?? null;
        }
        return { newState, finished, winner };
      }
      case 'WORD_GUESS': {
        const newState = { word: state.word, ...moveWordGuess(state, move.letter) };
        const finished = !!(newState.won || newState.lost);
        return { newState, finished, winner: newState.won ? userId : null };
      }
      case 'TRIVIA': {
        if (move.advanceQuestion) {
          if (!ctx.isHost) throw HttpError.forbidden('Only the host can advance questions');
          if (state.finished) throw HttpError.badRequest('Game already finished');
          const q = state.questions[state.current];
          const newState = advanceTrivia(state, q?.answer);
          return { newState, finished: !!newState.finished, winner: newState.winner ?? null };
        }
        const newState = moveTrivia(state, userId, move.answer, {
          advance: !!move.advance,
          playerIds: ctx.playerIds,
          isHost: ctx.isHost,
        });
        return { newState, finished: !!newState.finished, winner: newState.winner ?? null };
      }
      case 'DRAWING': {
        const newState = moveDrawing(state, userId, move);
        return { newState, finished: false, winner: null };
      }
      default:
        return { newState: state, finished: false, winner: null };
    }
  }

  /** Public viewer-safe session fetch used by socket broadcasts. */
  async getPublicSession(sessionId: string, viewerId?: string): Promise<GameSession | null> {
    const session = await this.getSessionWithPlayers(sessionId);
    return session ? this.formatSession(session, viewerId) : null;
  }

  private formatSession(session: any, viewerId?: string): GameSession {
    const state = JSON.parse(session.state as string);
    // Strip the answer key from trivia state sent to clients.
    if (session.gameType === 'TRIVIA' && state.questions) {
      state.questions = state.questions.map((q: any) => ({ ...q, answer: undefined }));
    }
    if (session.gameType === 'WORD_GUESS' && !state.revealWord && state.won !== true && state.lost !== true) {
      state.word = '•'.repeat(state.word?.length ?? 0);
    }
    if (session.gameType === 'DRAWING') {
      // Only the drawer sees the word.
      if (viewerId !== state.drawer) {
        state.word = state.word ? '•'.repeat(state.word.length) : state.word;
      }
    }
    return {
      id: session.id,
      roomId: session.roomId,
      gameType: session.gameType as GameType,
      status: session.status as 'WAITING' | 'ACTIVE' | 'FINISHED',
      state,
      players: session.players.map((p: any) => ({
        userId: p.userId,
        score: p.score,
        displayName: p.user?.displayName,
      })),
      updatedAt: session.updatedAt,
    };
  }
}

export const gameEngine = new GameEngine();
