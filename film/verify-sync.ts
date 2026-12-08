/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Checks that the rendered film, its captions, its chapter list, its transcript
 * and the database row all describe the same timeline.
 *
 * Run:  pnpm exec tsx film/verify-sync.ts
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { db, pool } from '../server/src/db/client';
import { videos } from '../server/src/db/schema';

const OUT = new URL('./out/', import.meta.url);
const file = (name: string) => new URL(name, OUT).pathname;
const failures: string[] = [];
const pass = (ok: boolean, label: string, detail: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}: ${detail}`);
  if (!ok) failures.push(label);
};

function duration(path: string): number {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path]).toString().trim();
  return Number(out);
}

function toSeconds(stamp: string): number {
  const [h, m, rest] = stamp.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(rest);
}

async function main() {
  const total = duration(file('kosha-film.mp4'));
  pass(total >= 100 && total <= 130, 'duration within 100–130 s', `${total.toFixed(1)} s`);
  pass(existsSync(file('kosha-film-poster.jpg')), 'poster exists', 'kosha-film-poster.jpg');
  pass(existsSync(file('transcript.md')), 'transcript exists', 'transcript.md');

  const chapters = JSON.parse(readFileSync(file('chapters.json'), 'utf8')) as Array<{ title: string; start: number }>;
  pass(chapters.length === 7, 'seven chapters', String(chapters.length));
  pass(chapters.every((c, i) => i === 0 || c.start > chapters[i - 1].start), 'chapter starts increase', chapters.map((c) => c.start.toFixed(1)).join(', '));
  pass(chapters[chapters.length - 1].start < total, 'last chapter starts before the end', `${chapters[chapters.length - 1].start} < ${total.toFixed(1)}`);

  const vtt = readFileSync(file('captions.vtt'), 'utf8');
  const cues = [...vtt.matchAll(/(\d{2}:\d{2}:\d{2}\.\d{2,3}) --> (\d{2}:\d{2}:\d{2}\.\d{2,3})\n(.+)/g)].map((m) => ({ start: toSeconds(m[1]), end: toSeconds(m[2]), text: m[3] }));
  pass(cues.length > 0, 'captions present', `${cues.length} cues`);
  pass(cues.every((c, i) => c.end > c.start && (i === 0 || c.start >= cues[i - 1].end)), 'cues are ordered and non-overlapping', 'monotonic');
  pass(cues.every((c) => c.end <= total), 'every cue ends before the film does', `last cue ${cues[cues.length - 1].end.toFixed(2)} s`);
  pass(cues.every((c) => !c.text.includes('\n')), 'captions are single-line', 'no line breaks');

  const inChapter = (t: number) => chapters.filter((c) => c.start <= t).length - 1;
  pass(cues.every((c) => inChapter(c.start) === inChapter(c.end)), 'every cue stays inside one chapter', 'no cue crosses a chapter boundary');
  const withCue = new Set(cues.map((c) => inChapter(c.start)));
  pass(chapters.slice(0, 6).every((_, i) => withCue.has(i)), 'every narrated chapter has captions', [...withCue].sort().join(','));

  const transcript = readFileSync(file('transcript.md'), 'utf8');
  pass(chapters.every((c) => transcript.toLowerCase().includes(c.title.toLowerCase().slice(0, 12))), 'transcript names every chapter', 'headings found');

  const [row] = await db.select().from(videos).orderBy(videos.id).limit(1);
  const latest = row ? (await db.select().from(videos)).at(-1) : undefined;
  pass(!!latest, 'film row registered', latest ? `#${latest.id} "${latest.title}"` : 'missing');
  if (latest) pass(Math.abs(Number(latest.durationS) - total) < 2, 'database duration matches the file', `${latest.durationS} s vs ${total.toFixed(1)} s`);

  await pool.end();
  console.log(failures.length === 0 ? `PASS: ${chapters.length} chapters, ${cues.length} cues, timeline consistent` : `FAIL: ${failures.join(', ')}`);
  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
