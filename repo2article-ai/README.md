<!--
  README.md — Repo2Article AI (Application Workspace)
  See ../README.md for the full master documentation and author profile.
-->

<div align="center">

<img src="https://placehold.co/1200x260/080F1D/C8A96B?text=Repo2Article+AI+%C2%B7+Cloud+Dynasty" alt="Repo2Article AI — Cloud Dynasty banner" width="100%" />

<h1>⚡ Repo2Article AI</h1>

<p>
  <strong>Evidence-backed developer content intelligence — GitHub repositories to technical articles, SEO clusters, change diffs, and DOCX/PDF exports.</strong>
</p>

<p>
  <em>Cloud Dynasty · Beyond Boundaries. Beyond Time.</em>
</p>

</div>

---

## Quick Start

Run from the workspace root (`..`) or directly inside `repo2article-ai/`:

```bash
# Install dependencies
npm install

# Start development server on http://localhost:3000
npm run dev

# Build, lint, and run all 4 unit test suites
npm run build
npm run lint
npm test
```

## Environment Variables

Copy `../.env.example` to `.env.local`. All keys are optional for offline Demo Mode:

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `DEMO_MODE` | No | Set `true` for offline sample analysis |
| `GITHUB_TOKEN` | No | Higher GitHub API rate limits and authorized private repository access |
| `OPENAI_API_KEY` | No | Optional prompt-fenced AI enrichment in Article Studio (falls back cleanly when unset) |
| `SEO_API_KEY` | No | Optional external SEO provider API key |
| `SEO_API_ENDPOINT` | No | Public HTTPS endpoint paired with `SEO_API_KEY` |
| `SEO_PROVIDER_NAME` | No | Display label for the connected SEO provider |
| `DATABASE_URL` | No | PostgreSQL connection string for production persistence (`prisma/schema.prisma`) |

## Modules (01–11)

- **01 · Dashboard** — Live stats, editorial pipeline, breakdowns, Light Realm contrast section, and Seven Pillars rail (`/`)
- **02 · Repository Analyzer** — Live/demo GitHub analysis with progress stages & cancellation (`/analyze`)
- **03 · Repo Intelligence** — Multi-repo stack summary, cross-repo comparison & content gaps (`/repositories`)
- **04 · Article Opportunities** — Traceable opportunities with CSV export (`/opportunities`)
- **05 · Article Studio** — Drafting, section regeneration, 6-dimension audit, CMS/DOCX/HTML/Markdown exports (`/studio`)
- **06 · SEO Intelligence** — Intent clustering & optional external SEO provider enrichment (`/seo`)
- **07 · Content Strategy** — Editorial roadmap board (`/strategy`)
- **08 · Repository History** — Saved snapshots, re-analyze, delete & compare (`/history`)
- **09 · Change Intelligence** — Live GitHub commit-range compare & offline snapshot diffs (`/changes`)
- **10 · Reports & Graph** — Interactive SVG knowledge graph, Mermaid (`.mmd`), risk scenarios, system audit, DOCX & print-ready PDF HTML exports (`/reports`)
- **11 · Settings** — Non-secret workspace defaults & safe server-side integration status (`/settings`)

## Author

**Rathod Ved Manishkumar** · [GitHub](https://github.com/Vedrathod21) · [LinkedIn](https://www.linkedin.com/in/ved-rathod-583b6b37a/) · [Blog](https://vedrathod2003.blogspot.com)

Full documentation, architecture diagram, benchmarks, and publishing checklist live in the root [`README.md`](../README.md).
