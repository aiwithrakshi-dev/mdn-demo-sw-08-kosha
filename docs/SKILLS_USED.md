# Skills and tools used

This build used the Manus webdev runtime and a set of specialised skills. Each entry says what the skill contributed and where its output lives, so a future maintainer can reproduce the step.

## Webdev

The project is a Manus webdev project (`flexible` template, server + database) with `pnpm dev` declared on port 3000. The webdev skill supplied the project lifecycle: initialise, declare the dev command, preview, checkpoint. All source lives in `/home/ubuntu/kosha`; the production build (`pnpm build`) is a plain Vite + esbuild build so it does not depend on the skill.

## Manus-managed MySQL

The database is a Manus-managed MySQL instance; `DATABASE_URL` is injected by the runtime. Drizzle migrations are applied on boot, and `pnpm seed -- --force` reseeds deterministically. Nothing in the app calls an external database.

## Text-to-speech (tts-prompter)

The film narration is six clips generated with Manus TTS — voice **Charon**, locale **en-IN**, one clip per chapter — and mixed at the measured durations. The prompts kept each paragraph verbatim in `turns[].text` with short style notes, which is why the transcript and the audio match word for word. Files: `film/audio/ch1.wav` … `ch6.wav`; transcript in `film/out/transcript.md`.

One clip (chapter 3) was regenerated after the copy changed from a millisecond claim to "in under a second", because the product should not promise a latency the seeded data does not always meet. The regenerated clip is 28.1 s and its word timings drove the caption offsets.

## Image generation

The seal-and-wordmark logo used in the masthead, the app rail, the favicon, the Open Graph image and the film end card was generated as an image asset and uploaded to the project's CDN (`app.config.ts` `logoUrl`, mirrored at `client/public/logo.png`). The 3D "vault gate" in the hero is a live three.js scene (raw three, see DECISIONS D24), not an image, so it stays crisp at any size.

## Video and film production (video-generation conventions)

The film follows the video-generation skill's conventions for structure (chapter cards, captions, end card), loudness and delivery, but the picture is assembled with ffmpeg from real screenshots rather than generative video: `scripts/film-shots.ts` captures the app, `film/build.ts` composes seven chapters at 1920×1080 with a drifting window, kicker/title band and single-line captions, and the narration is laid on the timeline. Output: `film/out/kosha-film.mp4` (~2:32), `poster.jpg`, `captions.vtt`, `chapters.json`.

ffmpeg lessons encoded in the build script: `drawtext` silently drops text after a multibyte character (so the script transliterates to ASCII for overlay text), and captions must be single-line.

## Read-special-images

Used to inspect the 1280×9108 landing-page capture and dense receipts without losing detail: the long screenshot is split into segments before review rather than downscaled whole.

## Built-in QA scripts (no skill, but part of the pipeline)

- `scripts/qa-shots.ts` — signs in as the demo owner, visits 34 routes, records console/page errors, scrolls each page to fire reveals, and saves screenshots.
- `scripts/mobile-shots.ts` — the same for a 390×844 viewport.
- `scripts/film-shots.ts` — captures the scenes used in the film, waiting for the playground's run button to become enabled.
- `scripts/lint-design.ts` — fails on raw colours outside the token layer.
- `scripts/check-credits.ts` — fails if a credit surface loses the name, WhatsApp number or website.

## Not used

No payment SDK, no external auth provider, no stock imagery, no lorem ipsum, no slide tooling. Every screen reads from the seeded database; the film shows the same screens.
