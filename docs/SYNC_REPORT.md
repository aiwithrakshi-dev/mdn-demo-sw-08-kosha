# Sync report — design, code, data, film

Kosha is one workspace viewed through four layers. This report records how each layer is kept consistent with the others, and what was re-synchronised in the final pass.

## 1. Design → code

| Design decision | Where it lives | Enforced by |
| --- | --- | --- |
| Palette and type scale | `client/src/styles/tokens.css`, `client/tailwind.config.ts` | `pnpm lint:design` (no raw colours), design-system page |
| Component behaviour (states, disabled reasons, confirmations) | `client/src/components/ui/` | Used by every page; states shown at `/app/design-system` |
| Type rhythm in composed class names | `client/src/lib/cn.ts` | `extendTailwindMerge` with the custom size keys (fixed this pass) |
| Chart colours | `--color-*` aliases in `tokens.css` | Reports charts resolve the same palette as the rest of the app |
| Credits and watermark | `shared/src/credits.ts` → footer, rail, watermark, receipts, film, about | `pnpm check:credits` |

## 2. Data → API → UI

Every screen reads from the seeded MySQL workspace; there is no mock layer.

| Domain | Tables | API | Screens |
| --- | --- | --- | --- |
| Identity | `users`, `memberships`, `sessions`, `invites` | `/auth/*`, `/team` | login, settings/team |
| Agents | `agents`, `agent_tokens` | `/agents` | agents, agent detail |
| Mandates | `mandates`, `mandate_versions`, `mandate_change_requests` | `/mandates` | mandates, editor, detail |
| Decisions | `spend_requests`, `decisions`, `approvals` | `/decisions`, `/approvals`, `/playground` | live, approvals, decisions |
| Money | `wallets`, `instruments`, `authorizations`, `ledger_entries` | `/wallets`, `/ledger` | wallets, ledger |
| Risk | `anomalies`, `incidents` | `/anomalies`, `/incidents` | anomalies, incidents |
| Integrations | `webhooks_out`, `webhook_deliveries`, `outbox`, `notifications` | `/webhooks`, `/notifications` | settings/webhooks, bell |
| Media | `videos` | `/videos` (public) | landing film section |

Consistency checks performed: the dashboard's approved total reconciles with the decisions table; wallet balances reconcile with ledger sums; the approvals count matches waiting rows; the report totals match the decision filters; the film's `videos` row points at the files that exist under `/media`.

## 3. Code → film

The film is not a separate asset set. `scripts/film-shots.ts` signs in to the same seeded workspace and captures the screens used in the chapters; `film/build.ts` composes them; `film/register.ts` writes the `videos` row the landing page reads. When the seed or the UI changes, the film is rebuilt from the new screens so a number on screen is a number in the database.

**Re-synchronised this pass:** the seed was re-run (refund timestamps clamped to the past), the film was re-captured and rebuilt (151.9 s, seven chapters, 152 s in the database), and the QA capture set was regenerated against the new data. The chapter count in the landing copy was corrected from eight to seven to match `chapters.json`.

## 4. Copy → product

- No millisecond or "instant" marketing claims remain on the landing, playground or about page. The dashboard's p95 figure is computed from recorded decision latency.
- The film says "in under a second" for the policy decision, which matches the recorded engine latency (median 47 ms, p95 70 ms in the seeded data).
- "Simulated" appears wherever money appears: banner, wallets, receipts, terms, privacy, film.

## 5. Documentation → reality

| Document | Checked against |
| --- | --- |
| `README.md` | commands actually run, demo accounts that log in, token that works |
| `DESIGN.md` | `tokens.css` values (corrected to the real hex values) |
| `docs/SCREEN_INVENTORY.md` | routes in `client/src/App.tsx` |
| `docs/FEATURE_MATRIX.md` | routes registered on the Express routers (89 handlers) |
| `docs/DECISIONS.md` | code as built, including the two late fixes (type merge, chart variables) |
| `docs/UI_AUDIT_REPORT.md` | issues found in captures and the commits that fixed them |
| `film/coverage.md` | `chapters.json` start times and transcript |
| This report | the final QA run and API smoke run |
