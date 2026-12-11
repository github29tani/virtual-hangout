export function CommunityGuidelines() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16 space-y-4">
      <h1 className="text-2xl font-bold">Community Guidelines</h1>
      <p className="text-text-muted text-sm">Last updated: {new Date().getFullYear()}</p>
      <ul className="text-text-muted leading-relaxed space-y-2 list-disc list-inside">
        <li>Be respectful to other users.</li>
        <li>Do not share copyrighted content without permission.</li>
        <li>No harassment, hate speech, or inappropriate content.</li>
        <li>Use the reporting system if you see violations.</li>
        <li>Moderators and admins may remove content and ban users who violate these rules.</li>
      </ul>
    </div>
  );
}
