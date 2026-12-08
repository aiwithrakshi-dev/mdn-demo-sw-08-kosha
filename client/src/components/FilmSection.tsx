/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Captions, Clock3, Play, ScrollText } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/core';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { PlaySeal, WhatsAppButton } from '@/components/ui/domain';

interface Video {
  id: number;
  kind: string;
  title: string;
  durationS: number;
  posterPath: string | null;
  captionsPath: string | null;
  chaptersPath: string | null;
  chapters: Array<{ title: string; start: number }> | null;
  transcript: string | null;
  filePaths: Record<string, string> | null;
  syncPassed: boolean;
}

export function FilmSection() {
  const videos = useQuery({ queryKey: ['videos'], queryFn: () => api<{ items: Video[] }>('/videos') });
  const film = videos.data?.items.find((v) => v.kind === 'film');
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const small = typeof window !== 'undefined' && window.innerWidth < 768;
  const mp4 = film?.filePaths?.[small ? 'mp4_720' : 'mp4_1080'];
  const webm = film?.filePaths?.['webm'];
  const duration = film?.durationS ? `${Math.floor(film.durationS / 60)}:${String(film.durationS % 60).padStart(2, '0')}` : '2:00';

  const seek = (seconds: number) => {
    const el = videoRef.current;
    if (!el) return;
    setStarted(true);
    el.currentTime = seconds;
    void el.play();
    el.focus();
  };

  return (
    <section id="film" className="scroll-mt-20 border-y border-line bg-surface-2/50 py-16 md:py-24">
      <div className="page-wrap">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-label uppercase tracking-wide text-primary">The product film</p>
            <h2 className="text-h1 text-ink">See Kosha in 2 minutes</h2>
            <p className="mt-1 max-w-[62ch] text-body text-ink-2">Seven chapters, one continuous story: from an agent’s identity to the receipt that explains the decision. Voiceover generated with AI.</p>
          </div>
          <p className="flex items-center gap-2 text-body-sm text-ink-2"><Clock3 className="h-4 w-4" aria-hidden /> {duration} · English captions · chapters</p>
        </div>

        <div className="mx-auto w-full max-w-film">
          <div className="relative aspect-video overflow-hidden rounded-xl border border-line bg-ink shadow-2" style={{ aspectRatio: '16 / 9' }}>
            {film && mp4 ? (
              <video
                ref={videoRef}
                className="h-full w-full object-cover"
                controls={started}
                playsInline
                preload="none"
                poster={film.posterPath ?? undefined}
                onPlay={() => setStarted(true)}
                aria-label="Kosha product film"
              >
                {webm ? <source src={webm} type="video/webm" /> : null}
                <source src={mp4} type="video/mp4" />
                {film.captionsPath ? <track kind="captions" src={film.captionsPath} srcLang="en" label="English" default /> : null}
              </video>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-surface-2 text-center">
                <p className="text-body-sm text-ink-2">The narrated product film is rendering. The script and chapters are below.</p>
              </div>
            )}
            {!started ? (
              <button
                className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/25 transition-colors hover:bg-black/30"
                onClick={() => {
                  setStarted(true);
                  void videoRef.current?.play();
                }}
                aria-label="Play the product film"
                disabled={!film}
              >
                <PlaySeal size={96} />
                <span className="rounded-full bg-surface px-4 py-1.5 text-body-sm font-semibold text-ink shadow-1">Watch the product film · {duration}</span>
              </button>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(film?.chapters ?? []).map((c, i) => (
              <button
                key={c.title}
                onClick={() => seek(c.start)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-body-sm text-ink hover:border-primary hover:text-primary"
              >
                <span className="font-mono text-[10px] text-ink-2">{String(i + 1).padStart(2, '0')}</span>
                {c.title}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" variant="secondary" onClick={() => setTranscriptOpen(true)}>
              <ScrollText className="h-4 w-4" aria-hidden /> Read the transcript
            </Button>
            <span className="inline-flex items-center gap-1.5 text-body-sm text-ink-2"><Captions className="h-4 w-4" aria-hidden /> Captions on by default</span>
            <WhatsAppButton variant="inline" label="Questions? Chat on WhatsApp" />
          </div>
        </div>
      </div>

      <Dialog open={transcriptOpen} onOpenChange={setTranscriptOpen}>
        <DialogContent title="Film transcript" description="The narration is generated with AI from this script and checked against the picture.">
          <div className="flex flex-col gap-3 text-body text-ink">
            {(film?.transcript ?? 'The transcript will appear here once the film is rendered.').split('\n').filter(Boolean).map((line, i) => (
              <p key={i} className={line.startsWith('#') ? 'mt-2 text-label uppercase tracking-wide text-primary' : ''}>{line.replace(/^#\s*/, '')}</p>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
