import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Link2 } from 'lucide-react';
import { ModalDialog } from '@/components/ModalDialog';
import { buildShareUrl, type SharePayload } from '@/core/share';
import { getTranslations } from '@/i18n/translations';
import { useChordPadStore } from '@/store/useChordPadStore';

export function ShareModal() {
  const { shareModalTarget, openShareModal, songs, setlists, settings } = useChordPadStore();
  const t = getTranslations(settings.locale);
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    if (!shareModalTarget || typeof window === 'undefined') return '';

    let payload: SharePayload | null = null;
    if (shareModalTarget.kind === 'song') {
      const song = songs.find((s) => s.id === shareModalTarget.id);
      if (!song) return '';
      payload = {
        v: 1,
        kind: 'song',
        title: song.title,
        artist: song.artist || undefined,
        key: song.key,
        capo: song.capo,
        tempo: song.tempo,
        timeSignature: song.timeSignature,
        tags: song.tags,
        content: song.content,
      };
    } else {
      const sl = setlists.find((s) => s.id === shareModalTarget.id);
      if (!sl) return '';
      const mappedSongs = sl.items
        .map((item) => {
          const song = songs.find((s) => s.id === item.songId);
          if (!song) return null;
          return {
            title: song.title,
            artist: song.artist || undefined,
            key: song.key,
            capo: song.capo,
            tempo: song.tempo,
            timeSignature: song.timeSignature,
            content: song.content,
            keyOverride: item.keyOverride,
            capoOverride: item.capoOverride,
            notes: item.notes,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      payload = {
        v: 1,
        kind: 'setlist',
        name: sl.name,
        date: sl.date,
        notes: sl.notes,
        songs: mappedSongs,
      };
    }

    return buildShareUrl(payload, window.location.href);
  }, [shareModalTarget, songs, setlists]);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback: select input
    }
  };

  return (
    <ModalDialog
      open={Boolean(shareModalTarget)}
      onClose={() => {
        setCopied(false);
        openShareModal(null);
      }}
      title={t.shareLink}
      closeLabel={t.close}
      maxWidthClass="w-[min(94vw,36rem)]"
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--cp-muted)]">{t.shareDescription}</p>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--cp-muted)]" />
            <input
              type="text"
              readOnly
              data-testid="share-url-input"
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-xl border border-[var(--cp-border)] bg-[var(--cp-bg)] py-2.5 pl-9 pr-3 font-mono text-xs text-[var(--cp-text)]"
            />
          </div>
          <button
            type="button"
            data-testid="copy-share-url-btn"
            onClick={() => void handleCopy()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--cp-accent)] px-4 py-2.5 text-xs font-bold text-zinc-950 hover:opacity-95"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? t.linkCopied : t.copyLink}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-[var(--cp-muted)]">
          <span>{shareUrl.length} chars (LZ-string compressed)</span>
          {shareUrl.length > 6000 && (
            <span className="inline-flex items-center gap-1 text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t.shareWarningLength}
            </span>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
