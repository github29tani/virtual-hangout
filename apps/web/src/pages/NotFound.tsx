import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center gap-6">
      <div className="text-7xl font-extrabold text-primary/20">404</div>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-text-muted text-sm max-w-sm">The page you&apos;re looking for doesn&apos;t exist or was moved.</p>
      <Link to="/" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-soft transition-colors">
        Back to Home
      </Link>
    </div>
  );
}
