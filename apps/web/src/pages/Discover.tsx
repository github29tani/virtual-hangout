import { Video } from 'lucide-react';
import { EmptyState } from '../components/layout/EmptyState.tsx';

export function Discover() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold mb-6">Discover Rooms</h1>
      <EmptyState
        icon={<Video size={28} />}
        title="No public rooms yet"
        description="Rooms will appear here once people create them. Create the first one!"
      />
    </div>
  );
}
