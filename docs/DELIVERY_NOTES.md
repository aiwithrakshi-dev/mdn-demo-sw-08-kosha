# Delivery notes (final state)

Commit `fce225f` on `main` (Kosha: production-ready spend controls for AI agents). Demo org reseeded at id 120007 (slug `brightline`). Dev server on port 3000; public URL `https://3000-iajmwu6fu128bu5fw15vy-cd63105c.sg1.manus.computer/` returns 200.

Final verification: pnpm check/test (8/8)/lint:design/check:credits/build all pass; production bundle boots on 3100 (/ 200, /app 200, /api/health ok); QA 34 routes 0 console/page errors; mobile 9 screens 0 errors; axe 7 screens × 2 themes 0 violations; overflow 112/112 clean; agent-auth-checks 6/6; film 122.2 s and verify-sync PASS; six feature clips on /guides; webhook signed delivery verified with HMAC match; data persists across restart (1330 decisions before and after); 3D chunk 120 KB gzip.

Deliverable paths for the Section 21 report:
- film/out/kosha-film.mp4, kosha-film-poster.jpg, captions.vtt, chapters.json, transcript.md; film/coverage.md; film/SYNC_REPORT.md; docs/QA.md; docs/SYNC_REPORT.md
- docs/samples/mandate-credential.json, mandate-credential.decoded.json, receipt.pdf, ledger-export.csv
- docs/ACCEPTANCE.md (deviations: no load test, no pixel-diff regression, no Lighthouse; 3D only landing + auth)
- README.md, DESIGN.md, docs/{DECISIONS,FEATURE_MATRIX,FEATURE_AUDIT_REPORT,SCREEN_INVENTORY,SKILLS_USED,UI_AUDIT_REPORT,TEST_REPORT,PROGRESS}.md, NOTICE
- screenshots: qa/shots (34), qa/mobile (9), qa/shots/guides-clips.png, hero-vault.png, login-vault.png
- scripts/agent-auth-checks.ts, scripts/a11y-viewports.ts, film/verify-sync.ts, film/clips.ts, load/decisions.js
