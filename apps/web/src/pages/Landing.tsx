import { Link } from 'react-router-dom';
import {
  Video,
  Music,
  Gamepad2,
  Users,
  MessageCircle,
  Share2,
  ChevronDown,
  Zap,
} from 'lucide-react';

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-card bg-card border border-white/5 p-6 flex flex-col gap-4 hover:border-primary/40 transition-all group">
      <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary/20 transition-colors">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold mb-1">{title}</h3>
        <p className="text-sm text-text-muted leading-relaxed">{description}</p>
      </div>
    </div>
  );
}

function HowItWorksStep({ num, title, description }: { num: number; title: string; description: string }) {
  return (
    <div className="flex gap-4 items-start">
      <div className="shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-bold text-white">
        {num}
      </div>
      <div>
        <h4 className="font-semibold mb-1">{title}</h4>
        <p className="text-sm text-text-muted">{description}</p>
      </div>
    </div>
  );
}

export function Landing() {
  return (
    <div className="min-h-screen bg-bg-base">
      {/* Hero */}
      <section className="relative flex flex-col items-center justify-center text-center px-4 py-24 sm:py-36 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/10 via-transparent to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-32 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-primary/15 blur-3xl"
        />

        <div className="relative z-10 max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs text-primary font-medium">
            <Zap size={12} />
            Synchronized. Social. Immersive.
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold leading-tight tracking-tight">
            Your People.{' '}
            <span className="bg-gradient-to-r from-primary via-secondary to-highlight bg-clip-text text-transparent">
              Your Room.
            </span>{' '}
            Your Moment.
          </h1>

          <p className="text-lg text-text-muted max-w-xl mx-auto leading-relaxed">
            Watch videos together, listen to music, play games, and talk in real time — all from one virtual room. Distance disappears.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Link
              to="/register"
              className="rounded-lg bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-soft transition-colors shadow-lg shadow-primary/30"
            >
              Get Started Free
            </Link>
            <Link
              to="/discover"
              className="rounded-lg border border-white/10 bg-white/5 px-6 py-3 font-semibold text-text-main hover:bg-white/10 transition-colors"
            >
              Browse Rooms
            </Link>
          </div>
        </div>

        <a
          href="#features"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 text-text-muted hover:text-text-main transition-colors animate-bounce"
          aria-label="Scroll to features"
        >
          <ChevronDown size={20} />
        </a>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-4 py-20">
        <div className="text-center mb-12 space-y-3">
          <h2 className="text-3xl font-bold">Everything in one room</h2>
          <p className="text-text-muted max-w-lg mx-auto">
            Watch, listen, play, and talk — no browser extensions, no extra apps.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <FeatureCard
            icon={<Video size={22} />}
            title="Synchronized Watch Parties"
            description="Play, pause, and seek together. YouTube and direct video URLs with real-time playback sync."
          />
          <FeatureCard
            icon={<Music size={22} />}
            title="Music Listening Rooms"
            description="Build a shared queue, vote on tracks, and groove together with synchronized playback."
          />
          <FeatureCard
            icon={<MessageCircle size={22} />}
            title="Real-Time Chat"
            description="React, reply, and mention friends. Chat history stays with the room."
          />
          <FeatureCard
            icon={<Users size={22} />}
            title="Voice & Video"
            description="Peer-to-peer voice and video calls right inside any room. No external app needed."
          />
          <FeatureCard
            icon={<Share2 size={22} />}
            title="Screen Sharing"
            description="Share your screen with everyone in the room instantly. Great for pair programming or sharing anything."
          />
          <FeatureCard
            icon={<Gamepad2 size={22} />}
            title="Multiplayer Games"
            description="Tic-Tac-Toe, Connect Four, Word Guessing, Trivia, and more — all playable inside the room."
          />
        </div>
      </section>

      {/* How it works */}
      <section className="bg-bg-secondary py-20">
        <div className="max-w-2xl mx-auto px-4 space-y-10">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-bold">Get started in 60 seconds</h2>
            <p className="text-text-muted">No configuration required.</p>
          </div>
          <div className="space-y-6">
            <HowItWorksStep num={1} title="Create a free account" description="Sign up with email and username — no credit card." />
            <HowItWorksStep num={2} title="Create or join a room" description="Pick a room type, set privacy, and share the link with friends." />
            <HowItWorksStep num={3} title="Start the experience" description="Add a video, turn on voice, and enjoy together in real time." />
          </div>
          <div className="flex justify-center pt-2">
            <Link
              to="/register"
              className="rounded-lg bg-primary px-8 py-3 font-semibold text-white hover:bg-primary-soft transition-colors"
            >
              Create your first room
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-2xl mx-auto px-4 py-20 space-y-6">
        <h2 className="text-2xl font-bold text-center mb-10">Frequently asked questions</h2>
        {[
          {
            q: 'Is Virtual Hangout free?',
            a: 'Yes. Core features are free. Create rooms, watch together, chat, and play games without paying anything.',
          },
          {
            q: 'Which video services are supported?',
            a: 'YouTube embeds and direct video URLs. Services that require login or use DRM (Netflix, Spotify, etc.) are not supported — the app shows a clear unavailable state rather than pretending otherwise.',
          },
          {
            q: 'How many people can join a room?',
            a: 'Up to 10 by default. The host can configure capacity in room settings.',
          },
          {
            q: 'Do I need to install anything?',
            a: 'No. Everything runs in a modern web browser. Voice, video, and screen sharing use standard browser WebRTC APIs.',
          },
        ].map(({ q, a }) => (
          <div key={q} className="rounded-card bg-card border border-white/5 p-5">
            <h3 className="font-semibold mb-2">{q}</h3>
            <p className="text-sm text-text-muted leading-relaxed">{a}</p>
          </div>
        ))}
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-10 text-center text-text-muted text-sm">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} Virtual Hangout. All rights reserved.</span>
          <div className="flex gap-4">
            <Link to="/terms" className="hover:text-text-main transition-colors">Terms</Link>
            <Link to="/privacy" className="hover:text-text-main transition-colors">Privacy</Link>
            <Link to="/community-guidelines" className="hover:text-text-main transition-colors">Community</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
