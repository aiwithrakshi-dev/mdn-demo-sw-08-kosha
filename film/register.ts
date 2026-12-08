/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Registers the built film (and its captions, chapters and poster) in the videos
 * table so the landing player, Guides page and Admin > System can serve it.
 */

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pool } from '../server/src/db/client';

const chapters = JSON.parse(readFileSync('film/out/chapters.json', 'utf8')) as Array<{ title: string; start: number }>;
const transcript = readFileSync('film/out/transcript.md', 'utf8');
const durationS = Math.round(
  Number(
    execSync('ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 film/out/kosha-film.mp4')
      .toString()
      .trim(),
  ),
);

const filePaths = {
  mp4: '/media/kosha-film.mp4',
  mp4_1080: '/media/kosha-film.mp4',
  mp4_720: '/media/kosha-film.mp4',
  webm: '',
  poster: '/media/kosha-film-poster.jpg',
  captions: '/media/captions.vtt',
  chapters: '/media/chapters.json',
  transcript: '/media/transcript.md',
};

async function main() {
  await pool.query("DELETE FROM videos WHERE kind = 'film'");
  const [result] = await pool.query(
    `INSERT INTO videos (kind, chapter, title, file_paths, chapters, transcript, captions_path, chapters_path, poster_path, duration_s, app_version, sync_passed)
     VALUES ('film', 'full', ?, CAST(? AS JSON), CAST(? AS JSON), ?, ?, ?, ?, ?, '1.0.0', 1)`,
    [
      'Kosha - signed mandates, real decisions',
      JSON.stringify(filePaths),
      JSON.stringify(chapters),
      transcript,
      '/media/captions.vtt',
      '/media/chapters.json',
      '/media/kosha-film-poster.jpg',
      durationS,
    ],
  );
  console.log('Film registered', result);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
