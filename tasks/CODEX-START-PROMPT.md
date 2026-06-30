# Codex / Claude Code Start Prompt

You are helping build an MVP for an Agentic & LLM Readiness Platform.

First read:
- README.md
- docs/00-PROJECT-BRIEF.md
- docs/01-MVP-SPEC.md
- docs/02-PARALLEL-WORKSTREAMS.md
- tasks/IMPLEMENTATION-BACKLOG.md

Build the project incrementally.

Rules:
- Keep modules separated.
- Use TypeScript types.
- Do not hardcode provider-specific logic.
- Build mock providers first.
- Make the app usable without real AI API keys.
- Add tests for crawler, extractor, and scoring.
- Every score must be explainable.
- Every AI output must be structured JSON.
- Do not promise guaranteed AI rankings.

Start by implementing:
1. Next.js project skeleton
2. Prisma schema
3. URL scan form
4. POST /api/scans
5. Basic crawler and extractor
6. Free teaser report
