import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel?: string;
  maxWidthClass?: string;
  children: ReactNode;
}

/**
 * Accessible modal dialog powered by the native <dialog> element.
 * Uses showModal(), closedby="any", and a pointer-outside fallback for browsers without closedby.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  closeLabel = 'Close',
  maxWidthClass = 'w-[min(94vw,40rem)]',
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without native closedby="any" (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className={['no-print', maxWidthClass].filter(Boolean).join(' ')}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex flex-col max-h-[88dvh]">
        <header className="flex items-center justify-between gap-4 border-b border-[var(--cp-border)] px-5 py-3.5">
          <h1 id={titleId} className="text-base font-semibold tracking-tight">
            {title}
          </h1>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cp-muted)] hover:bg-[var(--cp-surface-2)] hover:text-[var(--cp-text)] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  );
}
