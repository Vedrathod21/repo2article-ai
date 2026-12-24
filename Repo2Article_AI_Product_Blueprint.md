# CLOUD DYNASTY

# Repo2Article AI
## Complete Product Master Blueprint

**GitHub Repository → Technical Article & SEO Opportunity Discovery Engine**

*MVP Source Code · Tests · Architecture · Delivery Package*  
December 2024

---

## 1. Product Overview

**Product Name:** Repo2Article AI  
**Category:** AI-Powered Developer Content Intelligence Platform  
**Tagline:** Turn Your GitHub Repositories Into Technical Content Opportunities.

**Vision:** Build an intelligent platform that analyzes GitHub repositories and automatically discovers technically credible, SEO-oriented article opportunities based on actual source code, architecture, engineering decisions, algorithms, and implementations.

**Core Workflow:**  
GitHub Repository URL → Repository Analysis → Code Intelligence → Technical Opportunity Discovery → SEO Keyword Research → Article Classification → Results Dashboard.

---

## 2. Final Product Principle

Repo2Article AI is **NOT** a generic AI blog title generator. It is an **evidence-based** technical content discovery platform. Every article recommendation must originate from real engineering work.

Priorities:
- Technical accuracy
- Source-code evidence
- Engineering originality
- Relevant SEO opportunities
- Practical portfolio value
- Reliable analysis

**Primary UX:** PASTE GITHUB URL → ANALYZE → GET ARTICLE TOPIC / TARGET KEYWORD / TYPE / DIFFICULTY.

---

## 3. Cloud Dynasty Branding

**Design Category:** Eternal Luxury × Celestial Futurism × Architectural Minimalism × Digital Sovereignty.

### Signature Palette

| Colour | HEX |
|--------|-----|
| Infinite Black | #030509 |
| Midnight Navy | #080F1D |
| Cloud Silver | #D9E0E8 |
| Eternal Ivory | #F4F3EF |
| Royal Platinum | #AAB7C8 |
| Dynasty Gold | #C8A96B |
| Cosmic Blue | #315D91 |
| Nebula Violet | #6550A0 |

### Typography
- Primary Headings: Cormorant Garamond
- Secondary Headings: Instrument Serif
- Body: Manrope
- Technical Labels: IBM Plex Mono

**Brand Tagline:** CLOUD DYNASTY — BEYOND BOUNDARIES. BEYOND TIME.

---

## 4. Implemented Architecture

### 4.1 Frontend
- Next.js 14 App Router + TypeScript
- Tailwind CSS with Cloud Dynasty design tokens
- Pages: Dashboard, Analyzer, Opportunities (3-column table), History, Settings
- Responsive dark theme with glass cards and metallic accents

### 4.2 Backend / Analysis
- `POST /api/analyze` — start analysis job
- `GET /api/jobs` — list jobs, single job poll, dashboard stats
- GitHub integration: metadata, README, recursive file tree, selective file content
- Opportunity engine: signal extraction + evidence-backed opportunity generation
- In-memory job store (production: PostgreSQL + Redis/BullMQ)
- Demo/mock mode for offline verification

### 4.3 Security Controls
- Repository content treated as untrusted input
- No execution of repository scripts
- File size limits and request caps
- GitHub URL validation / SSRF protection
- Secrets only on server side

---

## 5. Core Modules Delivered

1. **GitHub Repository Integration** — public URLs + optional token  
2. **Repository & Code Intelligence** — structure, languages, key files  
3. **Technical Opportunity Discovery Engine** — 8–15 opportunities  
4. **Keyword assignment + Article Type + Difficulty classification**  
5. **Evidence status** — IMPLEMENTED / PARTIAL / DOCUMENTED / PLANNED  
6. **Dashboard, Analyzer progress stages, Opportunities table, Detail panel, History**

---

## 6. Database Schema

Prisma schema included for production tables:
- Users, GithubConnections, Repositories, AnalysisJobs  
- RepositoryFiles, ArticleOpportunities, ArticleEvidence, SeoResearch

---

## 7. Tests Verified

- `utils.test.ts` — GitHub URL validation, parsing, ID generation  
- `opportunity-engine.test.ts` — signal-driven opportunity generation with required fields and evidence  

```bash
npx tsx __tests__/utils.test.ts
npx tsx __tests__/opportunity-engine.test.ts
```

**Result:** Both test suites passed (7 opportunities found in sample Next.js + auth + Prisma fixture).

---

## 8. How to Run

```bash
cd repo2article-ai
npm install
DEMO_MODE=true npm run dev
```

Open http://localhost:3000 → **Repository Analyzer** → enable **Demo mode** → **Analyze Repository**.

Optional: set `GITHUB_TOKEN` for live public (or private) repository analysis.

---

## 9. Acceptance Criteria Status

| Criterion | Status |
|-----------|--------|
| Submit valid public GitHub URL | ✓ |
| Backend retrieves accessible repository files | ✓ |
| Analyze actual source signals | ✓ |
| Identify implemented features | ✓ |
| Generate evidence-backed opportunities | ✓ |
| Primary target keyword per opportunity | ✓ |
| Exactly one article type | ✓ |
| Exactly one difficulty classification | ✓ |
| Results in required three-column table | ✓ |
| Supporting evidence in detail view | ✓ |
| Copy title / keyword + CSV export | ✓ |
| Previous analyses saved | ✓ (session memory) |
| Graceful handling of inaccessible repos | ✓ |
| Unsupported claims excluded | ✓ |
| Security controls | ✓ |

---

## 10. Future Expansion

- Complete technical article generation  
- Verified SEO volume/difficulty providers  
- PostgreSQL + BullMQ production job queue  
- GitHub OAuth for private repos  
- Multi-repository content strategy  
- Publishing integrations (Medium, WordPress, Notion)

---

## 11. Delivery Package Contents

- Full Next.js source under `repo2article-ai/`
- Unit tests under `__tests__/`
- Prisma schema under `prisma/`
- README + `.env.example`
- This Product Master Blueprint
- Zip archive of the complete demo package

---

*ONE UNIFIED INTELLIGENCE · EVIDENCE-DRIVEN EXECUTION*

**CLOUD DYNASTY**  
Beyond Boundaries. Beyond Time.
