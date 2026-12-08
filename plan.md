# Kosha — implementation plan

## Product
Kosha is a spend-control layer and simulated wallet for AI agents. Agents ask to spend over an MCP server or REST API; a deny-by-default policy engine decides in real time; people approve what needs a human; every decision produces a plain-language receipt, a balanced double-entry ledger row and an audit trail. All money is simulated (integer paise).

## Approach
- **Monorepo** (pnpm workspaces): `shared/` (credits, money helpers, Zod schemas, policy definitions), `server/` (Express + TypeScript + Drizzle/MySQL + MCP SDK), `client/` (React 18 + Vite + Tailwind + Radix + TanStack + GSAP + R3F), `film/` (product film pipeline), `examples/` (demo agent).
- **One origin**: Express serves `/api/v1`, `/mcp`, and the client (Vite middleware in development, built assets in production) on port 3000.
- **Database**: Manus managed MySQL via Drizzle ORM (`mysql2`), real migrations applied on boot, idempotent deterministic seed.
- **Auth**: email + password (bcrypt), HttpOnly session cookie, roles enforced server-side, step-up password checks for signing, large approvals and freezes.
- **Simulation**: issuing partner, card network, merchants and email are local adapters labelled "Simulated". No payment SDK or external database.
- **Policy engine**: pure function in `shared/src/policy.ts`; returns every rule with input, limit and result; deny by default.
- **MCP**: official `@modelcontextprotocol/sdk` Streamable HTTP transport at `/mcp`, agent-token auth, tools for mandates, spend checks, requests, decisions, receipts, transactions and mandate-change requests.
- **Product film**: `film/` renders a GSAP timeline of real app screenshots in 1920×1080, narrated with Manus TTS, mixed with a synthesised pad, checked with ffprobe and word-timing offsets; embedded right after the hero.

## Project structure
```
kosha/
  shared/src/{credits,money,schemas,policy,types}.ts
  server/src/{index.ts,env.ts,db/,domain/,routes/,mcp/,jobs/,adapters/}
  server/src/db/{schema.ts,seed.ts,migrate.ts}
  client/src/{App.tsx,styles/,components/ui/,components/,pages/,motion/,lib/}
  film/{script.json,render.ts,capture.ts,build.ts}
  examples/agent-demo.ts
  docs/{PLAN,DECISIONS,SKILLS_USED,SCREEN_INVENTORY,UI_AUDIT_REPORT,FEATURE_MATRIX,FEATURE_AUDIT_REPORT,TEST_REPORT,ACCEPTANCE}.md
```

## Design — "The quiet vault"
Three candidate directions considered: (1) "quiet vault" — ivory paper, ink, burnished copper, seal motif (p=0.05); (2) "terminal ledger" — monospace-heavy dark terminal (p=0.03); (3) "editorial broadsheet" — newspaper rules and serif numerals (p=0.02). Chosen: **The quiet vault**.

- **Design movement**: Swiss bank-document modernism crossed with the physical ritual of a treasury seal — restrained, precise, trustworthy, paper-like.
- **Core principles**: numbers are the hero; one accent (copper) for action; every status is a word + icon + colour; almost no decoration beyond the seal.
- **Colour philosophy**: warm ivory paper and deep ink read like a well-kept ledger; copper is the stamp of human approval; green/red/amber are reserved for decision states, never for decoration.
- **Layout paradigm**: document-like pages with hairline rules, a persistent rail, and receipts that read at a 64-character measure; the live feed is a single ledger column, not a card wall.
- **Signature elements**: the embossed round seal with ring text; hairline ledger rules; tabular Martian Mono figures.
- **Interaction philosophy**: calm, deliberate, reversible; destructive actions are two-step; every disabled control explains itself.
- **Animation**: 0.1–0.5 s, power3.out, 8–12 px entrances, seals stamp with a scale settle (no bounce), instant under reduced motion.
- **Typography**: Hanken Grotesk (UI/display), Martian Mono (money, IDs, hashes), Noto Sans Kannada/Devanagari (local-language purposes).
- **Brand essence**: the treasury your agents can never empty — for finance and platform teams running autonomous agents; calm, exact, accountable.
- **Brand voice**: plain, confident, specific. "Let your AI agents spend, safely." / "Declined: the monthly cap would be exceeded."
- **Wordmark**: "Kosha" set in Hanken Grotesk 800 with a seal tile whose ring reads KOSHA · SPEND CONTROL.
- **Signature colour**: burnished copper `#9C4A22`.

## Build order
Phases 1–19 of the brief: setup → design system + credits → data/seed → auth → agents → mandates → policy engine → MCP + agent API → approvals → wallets/ledger → receipts → anomalies/kill switch/webhooks → remaining screens → landing → tests → audits → film → acceptance.
