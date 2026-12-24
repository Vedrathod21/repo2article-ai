# Repo2Article AI

**Turn Your GitHub Repositories Into Technical Content Opportunities.**

> Cloud Dynasty · Beyond Boundaries. Beyond Time.

Repo2Article AI is an evidence-based technical content discovery platform.  
Paste a GitHub repository URL → analyze real source code → receive article topic / target keyword / type / difficulty.

## Product Principle

This is **not** a generic AI blog-title generator.  
Every recommendation must originate from **real engineering work** with source-code evidence.

## Quick Start

```bash
# Install
npm install

# Development (demo mode works offline)
DEMO_MODE=true npm run dev

# Open http://localhost:3000
# Go to Repository Analyzer → enable Demo mode → Analyze
```

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GITHUB_TOKEN` | No | Personal access token for higher rate limits / private repos |
| `OPENAI_API_KEY` | No | Future LLM enrichment (pattern engine works without it) |
| `DEMO_MODE` | No | Force offline mock analysis (`true` / `false`) |
| `DATABASE_URL` | No | PostgreSQL connection (production) |

Copy `.env.example` to `.env.local`.

## Architecture

```
src/
  app/                  # Next.js App Router pages + API
    api/analyze/        # POST start analysis
    api/jobs/           # GET job status / list / dashboard stats
    analyze/            # Analyzer UI
    opportunities/      # 3-column results table
    history/            # Past analyses
    settings/
  components/           # Sidebar, shared UI
  lib/
    types.ts            # Domain types
    utils.ts
    analysis/
      github.ts         # GitHub API integration (no code execution)
      opportunity-engine.ts  # Evidence-based discovery
      orchestrator.ts   # Pipeline + in-memory job store
```

### Analysis Pipeline

1. Validate GitHub URL  
2. Fetch metadata, README, file tree  
3. Pull critical config/source files (size-capped)  
4. Extract technical signals (stack, auth, DB, AI, queues, tests, Docker, …)  
5. Generate 8–15 opportunities with evidence references  
6. Classify type + difficulty  
7. Persist job → display in Opportunities table  

## Branding — Cloud Dynasty

- **Palette**: Infinite Black `#030509`, Midnight Navy `#080F1D`, Dynasty Gold `#C8A96B`, Cosmic Blue `#315D91`, Nebula Violet `#6550A0`
- **Fonts**: Cormorant Garamond (headings), Instrument Serif, Manrope (body), IBM Plex Mono
- **Tone**: Eternal · Celestial · Sovereign · Intelligent

## Tests

```bash
npx tsx __tests__/utils.test.ts
npx tsx __tests__/opportunity-engine.test.ts
# or
node scripts/run-tests.mjs
```

## Production Roadmap

| Phase | Scope |
|-------|--------|
| 1 | Foundation (done) |
| 2 | Live GitHub integration (done for public repos) |
| 3 | Code intelligence + evidence (done) |
| 4 | AI discovery (pattern engine; LLM-ready) |
| 5 | Dashboard results (done) |
| 6 | History + caching (in-memory; PG next) |
| 7 | Verified SEO metrics integration |

Future: full article generation, multi-repo strategy, publishing integrations.

## Security

- Repository content is untrusted input  
- No execution of repository scripts  
- File-size and request limits  
- Secrets never sent to the browser  
- SSRF protection on GitHub URL parsing  

## License

MIT — Cloud Dynasty
