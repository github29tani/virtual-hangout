import { useState, useEffect, useRef } from 'react';
import { Gamepad2, Play, RotateCcw, Trophy } from 'lucide-react';
import { getSocket } from '../../services/socket.ts';
import { useAuthStore } from '../../stores/authStore.ts';

type GameType = 'TIC_TAC_TOE' | 'CONNECT_FOUR' | 'RPS' | 'WORD_GUESS' | 'TRIVIA' | 'DRAWING';

interface GameSession {
  id: string;
  roomId: string;
  gameType: GameType;
  status: 'WAITING' | 'ACTIVE' | 'FINISHED';
  state: any;
  players: Array<{ userId: string; score: number; displayName?: string }>;
  winner?: string | null;
}

const GAMES: Array<{ type: GameType; label: string; desc: string; minPlayers: number }> = [
  { type: 'TIC_TAC_TOE', label: 'Tic-Tac-Toe', desc: '2 players, X vs O', minPlayers: 2 },
  { type: 'CONNECT_FOUR', label: 'Connect Four', desc: '2 players, drop pieces', minPlayers: 2 },
  { type: 'RPS', label: 'Rock Paper Scissors', desc: '2 players, best of 5', minPlayers: 2 },
  { type: 'WORD_GUESS', label: 'Word Guess', desc: 'Guess the hidden word', minPlayers: 1 },
  { type: 'TRIVIA', label: 'Trivia Quiz', desc: 'Answer 5 questions', minPlayers: 1 },
  { type: 'DRAWING', label: 'Draw & Guess', desc: 'Draw and guess words', minPlayers: 2 },
];

interface Props { roomId: string; isHost: boolean; }

export function GamePanel({ roomId, isHost }: Props) {
  const { user } = useAuthStore();
  const [session, setSession] = useState<GameSession | null>(null);
  const [view, setView] = useState<'lobby' | 'waiting' | 'game'>('lobby');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawerWord, setDrawerWord] = useState<string | null>(null);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onDrawerWord = (d: { word: string }) => setDrawerWord(d.word);
    socket.on('game:drawer-word', onDrawerWord);
    return () => { socket.off('game:drawer-word', onDrawerWord); };
  }, []);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onState = (s: GameSession) => { setSession(s); if (s.status === 'ACTIVE') setView('game'); };
    const onFinished = ({ session: s }: { session: GameSession }) => { setSession(s); };
    socket.on('game:state', onState);
    socket.on('game:finished', onFinished);
    return () => { socket.off('game:state', onState); socket.off('game:finished', onFinished); };
  }, []);

  const joinGame = (type: GameType) => {
    getSocket()?.emit('game:join', { roomId, gameType: type }, (res: any) => {
      if (res?.ok) { setSession(res.session); setView('waiting'); }
    });
  };

  const startGame = () => {
    if (!session) return;
    getSocket()?.emit('game:start', { roomId, sessionId: session.id }, (res: any) => {
      if (res?.ok) { setSession(res.session); setView('game'); }
    });
  };

  const makeMove = (move: object) => {
    if (!session) return;
    getSocket()?.emit('game:move', { roomId, sessionId: session.id, move });
  };

  const leaveGame = () => {
    if (!session) return;
    getSocket()?.emit('game:leave', { roomId, sessionId: session.id }, () => {
      setSession(null); setView('lobby'); setDrawerWord(null);
    });
  };

  const restart = () => {
    if (!session) return;
    getSocket()?.emit('game:restart', { roomId, sessionId: session.id }, (res: any) => {
      if (res?.ok) setSession(res.session);
    });
  };

  const myIndex = session?.players.findIndex((p) => p.userId === user?.id) ?? -1;

  if (view === 'lobby') {
    return (
      <div className="p-3 space-y-2">
        <p className="text-xs text-text-muted font-medium uppercase tracking-wider mb-3">Choose a game</p>
        {GAMES.map((g) => (
          <button
            key={g.type}
            onClick={() => joinGame(g.type)}
            className="w-full flex items-center gap-3 bg-bg-secondary hover:bg-bg-card border border-white/10 hover:border-primary/40 rounded-xl p-3 transition-all text-left"
          >
            <Gamepad2 size={20} className="text-primary flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-text-main">{g.label}</p>
              <p className="text-xs text-text-muted">{g.desc}</p>
            </div>
          </button>
        ))}
      </div>
    );
  }

  if (view === 'waiting' && session) {
    return (
      <div className="p-4 flex flex-col items-center gap-4">
        <Gamepad2 size={32} className="text-primary" />
        <div className="text-center">
          <p className="font-semibold">{GAMES.find((g) => g.type === session.gameType)?.label}</p>
          <p className="text-sm text-text-muted mt-1">Waiting for players...</p>
        </div>
        <div className="w-full space-y-1">
          {session.players.map((p) => (
            <div key={p.userId} className="flex items-center gap-2 bg-bg-secondary rounded-lg px-3 py-2">
              <div className="w-2 h-2 rounded-full bg-success" />
              <span className="text-sm">{p.displayName ?? p.userId}</span>
            </div>
          ))}
        </div>
        {isHost && session.players.length >= 1 && (
          <button onClick={startGame} className="flex items-center gap-2 bg-primary text-white px-6 py-2 rounded-xl font-semibold hover:bg-primary/80 transition-colors">
            <Play size={16} /> Start Game
          </button>
        )}
        <button onClick={leaveGame} className="text-sm text-text-muted hover:text-error">
          ← Leave game
        </button>
      </div>
    );
  }

  if (view === 'game' && session) {
    return (
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
          <span className="text-sm font-medium">{GAMES.find((g) => g.type === session.gameType)?.label}</span>
          <div className="flex items-center gap-2">
            {isHost && session.status === 'FINISHED' && (
              <button onClick={restart} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
                <RotateCcw size={12} /> Restart
              </button>
            )}
            <button onClick={leaveGame} className="text-xs text-text-muted hover:text-error">Exit</button>
          </div>
        </div>

        {/* Score */}
        <div className="flex gap-2 px-3 py-2 border-b border-white/10">
          {session.players.map((p) => (
            <div key={p.userId} className="flex items-center gap-1 text-xs">
              <span className="text-text-muted">{p.displayName}:</span>
              <span className="font-bold text-primary">{p.score}</span>
            </div>
          ))}
        </div>

        {/* Winner banner */}
        {session.status === 'FINISHED' && (
          <div className="flex items-center gap-2 px-3 py-2 bg-success/10 border-b border-success/20 text-success text-sm font-medium">
            <Trophy size={16} />
            {session.winner ? `${session.players.find((p) => p.userId === session.winner)?.displayName ?? 'Someone'} wins!` : 'Draw!'}
          </div>
        )}

        {/* Game board */}
        <div className="flex-1 overflow-y-auto p-3">
          {session.gameType === 'TIC_TAC_TOE' && (
            <TicTacToe state={session.state} myIndex={myIndex} onMove={(cell) => makeMove({ cell })} active={session.status === 'ACTIVE'} />
          )}
          {session.gameType === 'CONNECT_FOUR' && (
            <ConnectFour state={session.state} myIndex={myIndex} onMove={(col) => makeMove({ col })} active={session.status === 'ACTIVE'} />
          )}
          {session.gameType === 'RPS' && (
            <RockPaperScissors state={session.state} userId={user?.id ?? ''} players={session.players} onMove={(choice) => makeMove({ choice })} active={session.status === 'ACTIVE'} />
          )}
          {session.gameType === 'WORD_GUESS' && (
            <WordGuess state={session.state} onMove={(letter) => makeMove({ letter })} active={session.status === 'ACTIVE'} />
          )}
          {session.gameType === 'TRIVIA' && (
            <Trivia state={session.state} userId={user?.id ?? ''} isHost={isHost} players={session.players} onMove={(answer) => makeMove({ answer })} onAdvance={() => makeMove({ advanceQuestion: true })} active={session.status === 'ACTIVE'} />
          )}
          {session.gameType === 'DRAWING' && (
            <DrawGuess state={session.state} userId={user?.id ?? ''} drawerWord={drawerWord} onMove={(m) => makeMove(m)} canvasRef={canvasRef} drawing={drawing} active={session.status === 'ACTIVE'} />
          )}
        </div>
      </div>
    );
  }

  return null;
}

// ─── Tic-Tac-Toe ─────────────────────────────────────────────────────────────
function TicTacToe({ state, myIndex, onMove, active }: { state: any; myIndex: number; onMove: (cell: number) => void; active: boolean }) {
  const myTurn = active && state.currentPlayer === myIndex;
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm text-text-muted">{myTurn ? 'Your turn' : "Opponent's turn"}</p>
      <div className="grid grid-cols-3 gap-1.5">
        {state.board.map((cell: string | null, i: number) => (
          <button
            key={i}
            onClick={() => myTurn && !cell && onMove(i)}
            disabled={!myTurn || !!cell}
            className={`w-16 h-16 rounded-xl border text-2xl font-bold flex items-center justify-center transition-all
              ${cell === 'X' ? 'text-primary border-primary/40 bg-primary/10' : cell === 'O' ? 'text-accent-secondary border-accent-secondary/40 bg-accent-secondary/10' : 'border-white/10 bg-bg-secondary hover:border-white/30 hover:bg-bg-card'}
              ${myTurn && !cell ? 'cursor-pointer' : 'cursor-default'}`}
          >
            {cell}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Connect Four ─────────────────────────────────────────────────────────────
function ConnectFour({ state, myIndex, onMove, active }: { state: any; myIndex: number; onMove: (col: number) => void; active: boolean }) {
  const myTurn = active && state.currentPlayer === myIndex;
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm text-text-muted">{myTurn ? 'Your turn' : "Opponent's turn"}</p>
      <div className="bg-blue-900 p-2 rounded-xl">
        {/* Column click buttons */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {Array(7).fill(null).map((_, c) => (
            <button key={c} onClick={() => myTurn && onMove(c)} disabled={!myTurn}
              className="h-5 rounded flex items-center justify-center hover:bg-white/20 disabled:opacity-0 text-white/60 text-xs">▼</button>
          ))}
        </div>
        {state.board.map((row: Array<string | null>, r: number) => (
          <div key={r} className="grid grid-cols-7 gap-1 mb-1">
            {row.map((cell, c) => (
              <div key={c} className={`w-8 h-8 rounded-full border-2 ${cell === 'R' ? 'bg-red-500 border-red-400' : cell === 'Y' ? 'bg-yellow-400 border-yellow-300' : 'bg-blue-950 border-blue-800'}`} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── RPS ──────────────────────────────────────────────────────────────────────
function RockPaperScissors({ state, userId, players, onMove, active }: { state: any; userId: string; players: Array<{ userId: string; displayName?: string }>; onMove: (c: string) => void; active: boolean }) {
  const myChoice = state.choices?.[userId];
  const choseCount = Object.keys(state.choices ?? {}).length;
  const opts = [{ k: 'rock', e: '🪨' }, { k: 'paper', e: '📄' }, { k: 'scissors', e: '✂️' }];
  const nameOf = (id: string) => players.find((p) => p.userId === id)?.displayName ?? 'Player';
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-xs text-text-muted">Round {state.round ?? 1} of {state.roundsTotal ?? 5}</p>
      {state.lastRound?.results && (
        <div className="text-center text-sm bg-bg-secondary rounded-xl p-3 w-full">
          <p className="text-text-muted">Round {state.lastRound.round} results</p>
          <div className="mt-1 space-y-0.5">
            {state.lastRound.results.map((r: any) => (
              <p key={r.userId} className={`text-xs ${r.won ? 'text-success font-medium' : 'text-text-muted'}`}>
                {nameOf(r.userId)}: {r.choice}{r.won ? ' ✓' : ''}
              </p>
            ))}
          </div>
        </div>
      )}
      {active && !myChoice && (
        <>
          <p className="text-sm text-text-muted">Choose your move{choseCount > 0 ? ` (${choseCount} chosen)` : ''}</p>
          <div className="flex gap-3">
            {opts.map((o) => (
              <button key={o.k} onClick={() => onMove(o.k)} className="text-4xl hover:scale-125 transition-transform p-3 bg-bg-secondary rounded-xl border border-white/10 hover:border-primary/40">
                {o.e}
              </button>
            ))}
          </div>
        </>
      )}
      {myChoice && <p className="text-sm text-text-muted">Waiting for others... You chose: {myChoice}</p>}
    </div>
  );
}

// ─── Word Guess ───────────────────────────────────────────────────────────────
function WordGuess({ state, onMove, active }: { state: any; onMove: (l: string) => void; active: boolean }) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  return (
    <div className="flex flex-col items-center gap-4">
      {/* Display */}
      <div className="flex gap-2 text-2xl font-mono font-bold">
        {state.display?.map((c: string, i: number) => (
          <span key={i} className={`${c !== '_' ? 'text-primary' : 'text-text-muted'}`}>{c}</span>
        ))}
      </div>

      {/* Lives */}
      <div className="flex items-center gap-2 text-sm">
        <span className="text-text-muted">Lives:</span>
        <div className="flex gap-1">
          {Array(6).fill(null).map((_, i) => (
            <div key={i} className={`w-3 h-3 rounded-full ${i < (state.lives ?? 0) ? 'bg-success' : 'bg-error/30'}`} />
          ))}
        </div>
      </div>

      {/* Guessed letters */}
      <div className="flex flex-wrap gap-1 justify-center">
        {alphabet.map((l) => (
          <button
            key={l}
            onClick={() => active && !state.guessed?.includes(l) && onMove(l)}
            disabled={!active || state.guessed?.includes(l) || state.won || state.lost}
            className={`w-7 h-7 rounded text-xs font-bold transition-colors
              ${state.guessed?.includes(l)
                ? (state.display ?? []).includes(l) ? 'bg-success/30 text-success' : 'bg-error/20 text-error/50'
                : 'bg-bg-secondary hover:bg-bg-card border border-white/10 text-text-main'
              } disabled:cursor-default`}
          >
            {l}
          </button>
        ))}
      </div>

      {(state.won || state.lost) && (
        <div className={`text-center font-bold ${state.won ? 'text-success' : 'text-error'}`}>
          {state.won ? '🎉 Correct!' : `💀 Game over! Word: ${state.word}`}
        </div>
      )}
    </div>
  );
}

// ─── Trivia ───────────────────────────────────────────────────────────────────
function Trivia({ state, userId, isHost, players, onMove, onAdvance, active }: { state: any; userId: string; isHost: boolean; players: Array<{ userId: string }>; onMove: (a: string) => void; onAdvance: () => void; active: boolean }) {
  const q = state.questions?.[state.current];
  const myAnswer = state.answers?.[userId];
  const answeredCount = Object.keys(state.answers ?? {}).length;
  const allAnswered = players.length > 0 && answeredCount >= players.length;
  const myResult = state.lastResult?.userId === userId ? state.lastResult : null;
  if (state.finished) return <div className="text-center text-text-muted py-8">Game complete!</div>;
  if (!q) return <div className="text-center text-text-muted">Game complete!</div>;
  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-xs text-text-muted">Question {(state.current ?? 0) + 1} of {state.questions?.length} · {answeredCount}/{players.length || '?'} answered</p>
        <p className="font-semibold mt-2">{q.q}</p>
      </div>
      <div className="grid grid-cols-1 gap-2">
        {q.options.map((opt: string) => (
          <button
            key={opt}
            onClick={() => active && !myAnswer && onMove(opt)}
            disabled={!!myAnswer || !active}
            className={`px-4 py-2.5 rounded-xl text-sm font-medium text-left transition-all border
              ${myAnswer === opt
                ? 'bg-primary/20 border-primary text-primary'
                : 'bg-bg-secondary border-white/10 hover:border-primary/40 hover:bg-bg-card text-text-main'
              } disabled:cursor-default`}
          >
            {opt}
          </button>
        ))}
      </div>
      {myResult && (
        <p className={`text-center text-sm font-medium ${myResult.correct ? 'text-success' : 'text-error'}`}>
          {myResult.correct ? '✓ Correct!' : '✗ Wrong'}
        </p>
      )}
      {myAnswer && !myResult && <p className="text-center text-sm text-text-muted">Answer locked in — waiting for others.</p>}
      {state.lastRevealedAnswer && (
        <p className="text-center text-xs text-text-muted">Last answer: <span className="text-text-main font-medium">{state.lastRevealedAnswer}</span></p>
      )}
      {isHost && active && (allAnswered || true) && (
        <div className="text-center">
          <button onClick={onAdvance} className="text-xs bg-primary/10 border border-primary/30 text-primary rounded-lg px-3 py-1.5 hover:bg-primary/20">
            {allAnswered ? 'Next question →' : 'Skip / Next question →'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Drawing & Guessing ───────────────────────────────────────────────────────
function DrawGuess({ state, userId, drawerWord, onMove, canvasRef, drawing, active }: { state: any; userId: string; drawerWord: string | null; onMove: (m: any) => void; canvasRef: React.RefObject<HTMLCanvasElement>; drawing: React.MutableRefObject<boolean>; active: boolean }) {
  const [guess, setGuess] = useState('');
  const isDrawer = state.drawer === userId;

  // Render strokes from server
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of state.strokes ?? []) {
      if (!stroke?.points?.length) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color ?? '#fff';
      ctx.lineWidth = stroke.width ?? 3;
      ctx.lineCap = 'round';
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (const pt of stroke.points.slice(1)) ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
  }, [state.strokes]);

  const handleDraw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !active) return;
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (e.type === 'mousedown') { drawing.current = true; }
    if (e.type === 'mouseup' || e.type === 'mouseleave') { drawing.current = false; }
    if (drawing.current && e.type === 'mousemove') {
      onMove({ type: 'stroke', stroke: { points: [{ x, y }], color: '#a78bfa', width: 3 } });
    }
  };

  return (
    <div className="space-y-3">
      {isDrawer && (
        <div className="text-center bg-primary/10 rounded-lg p-2 text-sm">
          Draw: <strong className="text-primary">{drawerWord ?? '••••'}</strong>
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={280} height={200}
        className="w-full bg-white rounded-xl cursor-crosshair"
        onMouseDown={handleDraw} onMouseMove={handleDraw}
        onMouseUp={handleDraw} onMouseLeave={handleDraw}
      />
      {!isDrawer && active && (
        <div className="flex gap-2">
          <input
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && guess) { onMove({ type: 'guess', text: guess }); setGuess(''); } }}
            placeholder="Your guess..."
            className="flex-1 bg-bg-secondary rounded-lg px-3 py-1.5 text-sm text-text-main outline-none border border-white/10 focus:border-primary/50"
          />
          <button onClick={() => { onMove({ type: 'guess', text: guess }); setGuess(''); }} className="bg-primary text-white px-3 rounded-lg text-sm">Guess</button>
        </div>
      )}
      <div className="space-y-1 max-h-24 overflow-y-auto">
        {state.guesses?.map((g: any, i: number) => (
          <div key={i} className={`text-xs px-2 py-1 rounded ${g.correct ? 'bg-success/10 text-success' : 'text-text-muted'}`}>
            {g.userId === userId ? 'You' : 'Player'}: {g.guess}
          </div>
        ))}
      </div>
    </div>
  );
}
