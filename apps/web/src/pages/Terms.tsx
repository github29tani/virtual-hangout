export function Terms() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-16 space-y-4">
      <h1 className="text-2xl font-bold">Terms of Service</h1>
      <p className="text-text-muted text-sm">Last updated: {new Date().getFullYear()}</p>
      <p className="text-text-muted leading-relaxed">
        By using Virtual Hangout, you agree to use the platform lawfully, respect other users, and not share content you
        do not have the rights to. We reserve the right to suspend accounts that violate community guidelines.
      </p>
    </div>
  );
}
