import { Link } from 'react-router-dom';

export function Features() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-16 space-y-10">
      <h1 className="text-3xl font-bold text-center">Features</h1>
      <p className="text-text-muted text-center max-w-xl mx-auto">
        Virtual Hangout includes synchronized video watch parties, music rooms, real-time chat, voice and video calls,
        screen sharing, and multiplayer games — all in one room.
      </p>
      <div className="flex justify-center">
        <Link to="/register" className="rounded-lg bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-soft transition-colors">
          Try it free
        </Link>
      </div>
    </div>
  );
}
