# Film sync report

Verified with `pnpm exec tsx film/verify-sync.ts` against the rendered file, the caption track, the chapter list, the transcript and the `videos` database row. Final run: **PASS — 7 chapters, 22 cues, timeline consistent**.

| Check | Result | Evidence |
| --- | --- | --- |
| Duration inside the 100–130 s brief | Pass | 122.2 s |
| Poster, transcript present | Pass | `out/kosha-film-poster.jpg`, `out/transcript.md` |
| Seven chapters, increasing starts | Pass | 0, 16.7, 37.1, 61.0, 77.5, 98.4, 118.2 s |
| Captions present, ordered, non-overlapping | Pass | 22 cues, monotonic |
| Every cue ends before the film does | Pass | last cue 117.39 s |
| Captions single-line (ffmpeg `drawtext` limit) | Pass | no line breaks |
| No cue crosses a chapter boundary | Pass | every cue inside one chapter |
| Every narrated chapter has captions | Pass | chapters 1–6 |
| Transcript names every chapter | Pass | headings found |
| Database row matches the file | Pass | row 210006, 122 s vs 122.2 s |

## What was fixed in this pass

The narration is played at 1.25× so the film fits the brief without cutting a chapter. The burned-in captions were already divided by that factor, but the WebVTT track was written with unscaled cue times, so captions drifted up to five seconds late and four cues crossed into the next chapter's title card (for example, chapter 2's last line ran to 40.9 s while chapter 3 began at 37.1 s). The VTT writer now applies the same `TEMPO` division and lead-in as the on-screen captions. After the fix every cue sits inside its chapter, and the two caption tracks (burned in and WebVTT) describe the same words at the same moments.

Spot frames at 40 s and 60 s confirm the picture, the chapter title and the burned-in caption line agree with the chapter list.

## Sound

Narration is a single clean voice track, resampled to 48 kHz and encoded as AAC at 192 kbps; there is no music bed, so nothing competes with the words. The film never autoplays with sound: it plays muted until the viewer presses play, and the player has no layout shift because the poster reserves the same 16:9 box.
