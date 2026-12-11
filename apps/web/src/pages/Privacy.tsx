export function Privacy() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16 space-y-4">
      <h1 className="text-2xl font-bold">Privacy Policy</h1>
      <p className="text-text-muted text-sm">Last updated: {new Date().getFullYear()}</p>
      <p className="text-text-muted leading-relaxed">
        We collect only the information necessary to operate the service (email, username, hashed password). We do not
        sell your data. Email addresses are never exposed to other users. You can delete your account at any time.
      </p>
    </div>
  );
}
