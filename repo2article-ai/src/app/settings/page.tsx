export default function SettingsPage() {
  return (
    <div>
      <header className="mb-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-cd-gold">
          06 · Settings
        </p>
        <h1 className="mt-2 font-heading text-4xl font-semibold text-cd-ivory">
          Settings
        </h1>
        <p className="mt-3 text-cd-muted max-w-xl">
          Configure GitHub access, AI providers, and analysis preferences.
        </p>
      </header>

      <div className="space-y-6 max-w-xl">
        <div className="cd-card p-6">
          <h2 className="font-heading text-xl text-cd-ivory">GitHub Integration</h2>
          <p className="mt-2 text-sm text-cd-muted">
            For private repositories, connect via GitHub OAuth. Public repos
            work without authentication (subject to GitHub rate limits).
          </p>
          <p className="mt-4 text-xs text-cd-platinum font-mono">
            GITHUB_TOKEN — set in environment (server-side only)
          </p>
        </div>

        <div className="cd-card p-6">
          <h2 className="font-heading text-xl text-cd-ivory">AI Provider</h2>
          <p className="mt-2 text-sm text-cd-muted">
            Production deployments use structured LLM outputs for richer
            opportunity discovery. Demo mode uses the deterministic pattern
            engine.
          </p>
          <p className="mt-4 text-xs text-cd-platinum font-mono">
            OPENAI_API_KEY — optional, server-side only
          </p>
        </div>

        <div className="cd-card p-6">
          <h2 className="font-heading text-xl text-cd-ivory">Security</h2>
          <ul className="mt-3 space-y-1 text-sm text-cd-muted">
            <li>• Repository content treated as untrusted input</li>
            <li>• No execution of repository scripts</li>
            <li>• File size and request limits enforced</li>
            <li>• Tokens never exposed to the client</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
