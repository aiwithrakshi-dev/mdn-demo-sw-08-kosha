/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Builds the narrated product film from captured scenes and generated narration.
 * Output: film/out/kosha-film.mp4, poster, captions.vtt, chapters.json, transcript.md
 *
 * Run: pnpm --filter @kosha/film build   (from the repo root)
 */

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FILM_DIR = path.dirname(fileURLToPath(import.meta.url));
process.chdir(FILM_DIR);

const OUT = 'out';
const TMP = 'tmp';
const W = 1920;
const H = 1080;
const FPS = 30;
const LEAD = 0.8; // silence before narration
const TAIL = 0.6; // breathing room after narration
// Narration is played slightly faster so the film fits the 100-130 s brief without
// cutting any chapter. Cue times are divided by the same factor, so captions stay in sync.
const TEMPO = 1.25;
const BRAND_FONT = '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf';
const BODY_FONT = '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf';

type Cue = { start: number; end: number; text: string };
type Chapter = {
  n: number;
  kicker: string;
  title: string;
  scene: string;
  audio: string;
  cues: Cue[];
};

const chapters: Chapter[] = [
  {
    n: 1,
    kicker: '01 — The problem',
    title: 'Every agent needs a leash',
    scene: 'scenes/ch1-landing.png',
    audio: 'audio/ch1.wav',
    cues: [
      { start: 0.4, end: 4.5, text: 'Every day, AI agents get better at doing things on their own.' },
      { start: 4.5, end: 7.9, text: 'They book, they buy, they pay.' },
      { start: 7.9, end: 14.6, text: 'And the moment an agent can move money, a single bad prompt becomes a purchase nobody approved.' },
    ],
  },
  {
    n: 2,
    kicker: '02 — Mandates',
    title: 'A mandate is a promise, signed',
    scene: 'scenes/ch2-mandate.png',
    audio: 'audio/ch2.wav',
    cues: [
      { start: 0.3, end: 9.9, text: 'It starts with a mandate — a signed, versioned policy that says who may spend, where, on what, how much, and until when.' },
      { start: 9.9, end: 13.6, text: 'Caps per transaction, per day, per month.' },
      { start: 13.6, end: 17.8, text: 'Allowed merchants, categories, countries, and hours.' },
      { start: 17.8, end: 23.4, text: 'The organization signs it with its own key, and every change is a new version.' },
    ],
  },
  {
    n: 3,
    kicker: '03 — Policy engine',
    title: 'A decision in under a second',
    scene: 'scenes/ch3-decision.png',
    audio: 'audio/ch3.wav',
    cues: [
      { start: 0.4, end: 11.1, text: 'When an agent asks to spend, Kosha checks the rules in order: identity, signature, nonce, mandate dates, merchant, category, caps, and risk.' },
      { start: 11.1, end: 14.1, text: 'Category, caps, and risk.' },
      { start: 14.1, end: 20.4, text: 'In under a second, the answer is approved, declined, or needs a human.' },
      { start: 20.4, end: 27.8, text: 'Declines say exactly which rule failed, and every decision is recorded before a rupee moves.' },
    ],
  },
  {
    n: 4,
    kicker: '04 — Human approval',
    title: "When a policy isn't enough",
    scene: 'scenes/ch4-approvals.png',
    audio: 'audio/ch4.wav',
    cues: [
      { start: 0.3, end: 3.4, text: 'Some requests are too large for a policy alone.' },
      { start: 3.4, end: 11.2, text: 'Those wait in an approvals inbox with the cart, the rule that triggered review, and the agent’s recent history.' },
      { start: 11.2, end: 18.7, text: 'A person with the right limit approves or declines, with step-up authentication, before the request expires.' },
    ],
  },
  {
    n: 5,
    kicker: '05 — Receipts & ledger',
    title: 'Every rupee leaves a receipt',
    scene: 'scenes/ch5-receipt.png',
    audio: 'audio/ch5.wav',
    cues: [
      { start: 0.4, end: 9.4, text: 'Every decision produces a receipt: the amount, the merchant, the mandate version, and every rule with its result.' },
      { start: 9.4, end: 15.2, text: 'A hash seals the content so anyone can verify it wasn’t edited.' },
      { start: 15.2, end: 18.4, text: 'Share a link, or download a PDF.' },
      { start: 18.4, end: 24.1, text: 'The ledger records every movement twice, so the books always balance.' },
    ],
  },
  {
    n: 6,
    kicker: '06 — Kill switch',
    title: 'One switch, every agent',
    scene: 'scenes/ch6-live.png',
    audio: 'audio/ch6.wav',
    cues: [
      { start: 0.4, end: 6.1, text: 'And when something feels wrong, one switch freezes every agent at once.' },
      { start: 6.1, end: 12.4, text: 'Holds stop, new requests are declined, and the incident is logged with everything else.' },
      { start: 12.4, end: 18.5, text: 'Kosha: signed mandates, real decisions, receipts for every rupee.' },
      { start: 18.5, end: 22.7, text: 'Design and development by mydesignnexus.' },
    ],
  },
];

function sh(cmd: string) {
  execSync(cmd, { stdio: 'inherit', shell: '/bin/bash' });
}

function duration(file: string): number {
  const s = execSync(`ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 ${file}`).toString().trim();
  return Number(s);
}

/**
 * ffmpeg's drawtext mis-counts multibyte glyphs when sizing its text buffer and
 * silently drops trailing characters, so keep on-screen text ASCII-safe.
 */
function ascii(text: string): string {
  return text
    .replace(/[—–]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7E]/g, '');
}

function textFile(name: string, text: string): string {
  const path = `${TMP}/${name}.txt`;
  writeFileSync(path, ascii(text), 'utf8');
  return path;
}

function drawtext(opts: { file: string; font: string; size: number; x: string; y: string; color?: string; box?: boolean; enable?: string; alpha?: string }) {
  const parts = [
    `fontfile=${opts.font}`,
    `textfile=${opts.file}`,
    `fontsize=${opts.size}`,
    `fontcolor=${opts.color ?? 'white'}`,
    `x=${opts.x}`,
    `y=${opts.y}`,
  ];
  if (opts.box) parts.push('box=1', 'boxcolor=black@0.55', 'boxborderw=18');
  if (opts.enable) parts.push(`enable='${opts.enable}'`);
  if (opts.alpha) parts.push(`alpha='${opts.alpha}'`);
  return `drawtext=${parts.join(':')}`;
}

function chapterClip(ch: Chapter): { file: string; start: number; duration: number } {
  const audioDur = duration(ch.audio) / TEMPO;
  const total = Number((LEAD + audioDur + TAIL).toFixed(2));
  const clip = `${TMP}/ch${ch.n}.mp4`;

  const filters: string[] = [
    // The screenshot sits in a drifting "window" on a dark canvas.
    `[1:v]scale=1360:765:flags=lanczos,crop=1330:748:x='(iw-ow)*0.5+(iw-ow)*0.25*sin(t*0.06)':y='(ih-oh)*0.5+(ih-oh)*0.25*cos(t*0.05)',drawbox=x=0:y=0:w=iw:h=ih:color=0x2A3A33@1:t=2[win]`,
    `[0:v][win]overlay=295:110[bg]`,
    `[bg]drawbox=x=0:y=878:w=iw:h=202:color=0x0E1613@1:t=fill`,
    drawtext({ file: textFile(`ch${ch.n}-kicker`, ch.kicker.toUpperCase()), font: BODY_FONT, size: 24, x: '80', y: '904', color: '#C9F269' }),
    drawtext({ file: textFile(`ch${ch.n}-title`, ch.title), font: BRAND_FONT, size: 46, x: '80', y: '936' }),
  ];

  ch.cues.forEach((cue, i) => {
    const start = cue.start / TEMPO + LEAD;
    const end = cue.end / TEMPO + LEAD;
    filters.push(
      drawtext({
        file: textFile(`ch${ch.n}-cue${i}`, cue.text),
        font: BODY_FONT,
        size: 26,
        x: '80',
        y: '1006',
        color: '#D8E0DC',
        enable: `gte(t,${start.toFixed(2)})*lte(t,${end.toFixed(2)})`,
      }),
    );
  });

  // Persistent brand watermark (Section 14).
  filters.push(
    drawtext({ file: textFile('wm-brand', 'KOSHA'), font: BRAND_FONT, size: 30, x: '80', y: '56' }),
    drawtext({ file: textFile('wm-credit', 'A film by mydesignnexus'), font: BODY_FONT, size: 24, x: 'w-tw-80', y: '62', color: '#E8EDEA' }),
  );
  filters.push('fps=30,format=yuv420p[v]');
  filters.push(`[2:a]aresample=48000,aformat=channel_layouts=stereo,atempo=${TEMPO},adelay=${LEAD * 1000}:all=1,apad=pad_dur=${TAIL}[a]`);

  sh(
    `ffmpeg -y -loglevel error -f lavfi -i color=c=0x0E1613:s=${W}x${H}:r=${FPS} -loop 1 -i ${ch.scene} -i ${ch.audio} ` +
      `-filter_complex "${filters.join(',')}" -map "[v]" -map "[a]" ` +
      `-t ${total} -r ${FPS} -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart ${clip}`,
  );
  return { file: clip, start: 0, duration: total };
}

function endCard(): { file: string; duration: number } {
  const d = 4;
  const filters = [
    `[0:v]format=yuv420p`,
    drawtext({ file: textFile('end-brand', 'Kosha'), font: BRAND_FONT, size: 110, x: '(w-tw)/2', y: 'h/2-200' }),
    drawtext({ file: textFile('end-tag', 'Spend controls for AI agents'), font: BODY_FONT, size: 40, x: '(w-tw)/2', y: 'h/2-50', color: '#C9F269' }),
    drawtext({ file: textFile('end-credit', 'Design & development by mydesignnexus'), font: BODY_FONT, size: 30, x: '(w-tw)/2', y: 'h/2+60' }),
    drawtext({ file: textFile('end-contact', 'WhatsApp +91 8861 241984  ·  www.mydesignnexus.in'), font: BODY_FONT, size: 26, x: '(w-tw)/2', y: 'h/2+120', color: '#B9C4BF' }),
  ];
  filters.push(`fade=t=in:st=0:d=0.6,format=yuv420p[v]`);
  sh(
    `ffmpeg -y -loglevel error -f lavfi -i color=c=0x0E1613:s=${W}x${H}:r=${FPS}:d=${d} ` +
      `-f lavfi -i anullsrc=r=48000:cl=stereo ` +
      `-filter_complex "${filters.join(',')}" -map "[v]" -map 1:a -t ${d} ` +
      `-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart ${TMP}/end.mp4`,
  );
  return { file: `${TMP}/end.mp4`, duration: d };
}

function vttTime(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = (s % 60).toFixed(2).padStart(5, '0');
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${sec}`;
}

function main() {
  if (!existsSync('scenes/ch1-landing.png')) throw new Error('Run scripts/film-shots.ts first');
  for (const ch of chapters) if (!existsSync(ch.audio)) throw new Error(`Missing ${ch.audio}`);
  rmSync(TMP, { recursive: true, force: true });
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  mkdirSync(OUT, { recursive: true });

  const clips: Array<{ file: string; duration: number }> = [];
  const chapterStarts: Array<{ title: string; start: number }> = [];
  const cues: Array<{ start: number; end: number; text: string }> = [];
  const transcript: string[] = [];
  let t = 0;

  for (const ch of chapters) {
    const clip = chapterClip(ch);
    chapterStarts.push({ title: ch.title, start: Number(t.toFixed(2)) });
    transcript.push(`## ${ch.kicker} — ${ch.title}\n`);
    for (const cue of ch.cues) {
      // Same tempo scaling and lead-in as the burned-in captions inside the clip.
      cues.push({ start: t + LEAD + cue.start / TEMPO, end: t + LEAD + cue.end / TEMPO, text: cue.text });
      transcript.push(`${cue.text}\n`);
    }
    transcript.push('');
    clips.push({ file: clip.file, duration: clip.duration });
    t += clip.duration;
  }

  const end = endCard();
  chapterStarts.push({ title: 'mydesignnexus', start: Number(t.toFixed(2)) });
  clips.push({ file: end.file, duration: end.duration });
  t += end.duration;

  writeFileSync(
    `${TMP}/list.txt`,
    clips.map((c) => `file '${c.file.startsWith('tmp/') ? c.file.replace('tmp/', '') : c.file}'`).join('\n') + '\n',
  );
  sh(`ffmpeg -y -loglevel error -f concat -safe 0 -i ${TMP}/list.txt -c copy -movflags +faststart ${OUT}/kosha-film.mp4`);

  // Poster from the opening chapter.
  sh(`ffmpeg -y -loglevel error -ss 95 -i ${OUT}/kosha-film.mp4 -frames:v 1 -q:v 2 ${OUT}/kosha-film-poster.jpg`);

  // Captions (VTT) and chapters.
  let vtt = 'WEBVTT\n\n';
  cues.forEach((c, i) => {
    vtt += `${i + 1}\n${vttTime(c.start)} --> ${vttTime(c.end)}\n${c.text}\n\n`;
  });
  writeFileSync(`${OUT}/captions.vtt`, vtt, 'utf8');
  writeFileSync(`${OUT}/chapters.json`, JSON.stringify(chapterStarts, null, 2));
  writeFileSync(`${OUT}/transcript.md`, `# Kosha — product film transcript\n\nNarration voice: Charon · English (India)\n\n${transcript.join('\n')}`);

  const totalDur = duration(`${OUT}/kosha-film.mp4`);
  console.log(`Film built: ${OUT}/kosha-film.mp4 (${totalDur.toFixed(1)} s, ${chapterStarts.length} chapters)`);
}

main();
