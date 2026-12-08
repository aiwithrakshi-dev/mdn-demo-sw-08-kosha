/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Cuts one short feature clip per narrated chapter out of the finished film,
 * writes a poster for each, and registers them as `feature_clip` rows so the
 * /guides page can play them without any placeholder state.
 *
 * Run after film/build.ts and film/register.ts:  pnpm exec tsx film/clips.ts
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { pool } from '../server/src/db/client';

const OUT = 'film/out';
const CLIPS = `${OUT}/clips`;
const chapters = JSON.parse(readFileSync(`${OUT}/chapters.json`, 'utf8')) as Array<{ title: string; start: number }>;
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', `${OUT}/kosha-film.mp4`]).toString().trim());

const titles = [
  'Every agent needs a leash',
  'A mandate is a promise, signed',
  'A decision in under a second',
  "When a policy isn't enough",
  'Every rupee leaves a receipt',
  'One switch, every agent',
];

async function main() {
  mkdirSync(CLIPS, { recursive: true });
  await pool.query("DELETE FROM videos WHERE kind = 'feature_clip'");
  for (let i = 0; i < 6; i++) {
    const from = chapters[i].start + 0.4;
    const to = Math.min(chapters[i + 1].start - 0.2, duration);
    const clipDuration = Number((to - from).toFixed(2));
    const mp4 = `${CLIPS}/ch${i + 1}.mp4`;
    const poster = `${CLIPS}/ch${i + 1}.jpg`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(clipDuration), '-i', `${OUT}/kosha-film.mp4`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', mp4]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '1', '-i', mp4, '-frames:v', '1', '-q:v', '3', poster]);
    const filePaths = { mp4: `/media/clips/ch${i + 1}.mp4`, poster: `/media/clips/ch${i + 1}.jpg` };
    await pool.query(
      `INSERT INTO videos (kind, chapter, title, file_paths, poster_path, duration_s, app_version, sync_passed)
       VALUES ('feature_clip', ?, ?, CAST(? AS JSON), ?, ?, '1.0.0', 1)`,
      [String(i + 1).padStart(2, '0'), titles[i], JSON.stringify(filePaths), filePaths.poster, Math.round(clipDuration)],
    );
    console.log(`clip ${i + 1}: ${titles[i]} — ${clipDuration.toFixed(1)} s`);
  }
  console.log('Feature clips registered');
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
