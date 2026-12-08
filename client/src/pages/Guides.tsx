/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import { api } from '@/lib/api';
import { PublicLayout } from '@/components/PublicLayout';
import { Button } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { Credit, EmptyState } from '@/components/ui/domain';

interface Video {
  id: number;
  kind: string;
  chapter: string | null;
  title: string;
  filePaths: Record<string, string> | null;
  posterPath: string | null;
  durationS: number;
}

const CHAPTER_FALLBACK = [
  { title: 'The problem', start: 0 },
  { title: 'The mandate', start: 26 },
  { title: 'The decision', start: 58 },
  { title: 'The receipt', start: 96 },
];

export default function Guides() {
  const q = useQuery({ queryKey: ['videos'], queryFn: () => api<{ items: Video[] }>('/videos') });
  const [playing, setPlaying] = useState<Video | null>(null);
  const clips = (q.data?.items ?? []).filter((v) => v.kind === 'feature_clip');
  const film = (q.data?.items ?? []).find((v) => v.kind === 'film');

  return (
    <PublicLayout>
      <div className="page-wrap py-10">
        <p className="text-label uppercase tracking-wide text-primary">Guides</p>
        <h1 className="mt-1 text-display text-ink">Short clips for every feature</h1>
        <p className="mt-3 max-w-[62ch] text-body text-ink-2">Each clip walks through one part of Kosha against the live demo. Start with the film if you want the whole story first.</p>

        {q.isLoading ? (
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-48 animate-pulse rounded-lg bg-surface-2" />)}</div>
        ) : clips.length === 0 ? (
          <div className="mt-8 rounded-lg border border-line bg-surface">
            <EmptyState
              title="No clips in this workspace yet"
              body="The narrated product film covers the same ground chapter by chapter. Open it on the landing page, or jump straight into the live demo."
              action={<div className="flex flex-wrap justify-center gap-2"><Link to="/#film"><Button variant="primary"><Play className="h-4 w-4" /> Watch the film</Button></Link><Link to="/app/playground"><Button>Try the playground</Button></Link></div>}
            />
            <div className="border-t border-line px-4 py-4">
              <p className="text-label uppercase tracking-wide text-ink-2">Chapters in the film</p>
              <ol className="mt-2 grid gap-2 sm:grid-cols-2">
                {CHAPTER_FALLBACK.map((c, i) => (
                  <li key={c.title} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-body-sm text-ink"><span className="font-mono text-[11px] text-ink-2">{String(i + 1).padStart(2, '0')}</span>{c.title}</li>
                ))}
              </ol>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {clips.map((c) => (
              <button key={c.id} onClick={() => setPlaying(c)} className="group overflow-hidden rounded-lg border border-line bg-surface text-left hover:border-primary">
                <div className="relative aspect-video bg-ink">
                  {c.posterPath ? <img src={c.filePaths?.poster} alt="" className="h-full w-full object-cover opacity-80" /> : null}
                  <span className="absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-paper/90 p-3 text-ink shadow-2"><Play className="h-5 w-5" /></span></span>
                  {c.durationS ? <span className="absolute bottom-2 right-2 rounded-sm bg-ink/80 px-1.5 py-0.5 font-mono text-[11px] text-paper">{Math.floor(c.durationS / 60)}:{String(c.durationS % 60).padStart(2, '0')}</span> : null}
                </div>
                <div className="p-4"><p className="text-body font-semibold text-ink">{c.title}</p><p className="text-body-sm text-ink-2">{c.chapter ?? 'Feature walkthrough'}</p></div>
              </button>
            ))}
          </div>
        )}

        {film ? (
          <section className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
            <div><p className="text-h3 text-ink">{film.title}</p><p className="text-body-sm text-ink-2">The full narrated film, {film.durationS ? `${Math.floor(film.durationS / 60)} min` : 'a few minutes'} long.</p></div>
            <Button variant="primary" onClick={() => setPlaying(film)}><Play className="h-4 w-4" /> Watch the film</Button>
          </section>
        ) : null}

        <div className="mt-8 border-t border-line pt-4"><Credit /></div>
      </div>

      <Dialog open={!!playing} onOpenChange={(v) => !v && setPlaying(null)}>
        <DialogContent title={playing?.title ?? 'Guide'} description={playing?.chapter ?? undefined} size="lg">
          {playing?.filePaths?.mp4 ? <video className="w-full rounded-md" controls autoPlay src={playing.filePaths.mp4} poster={playing.posterPath ?? undefined} /> : <p className="text-body-sm text-ink-2">This clip is not available yet.</p>}
        </DialogContent>
      </Dialog>
    </PublicLayout>
  );
}
