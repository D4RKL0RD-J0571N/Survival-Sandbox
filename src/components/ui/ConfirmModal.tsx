import { AlertTriangle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ActionButton } from './GamePrimitives';
import { Panel, UiDivider, UiEmblem } from './UiFrame';

export interface ConfirmModalProps {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Reusable confirmation modal for destructive or irreversible operations
 * (such as deleting a saved world from IndexedDB).
 */
export function ConfirmModal({
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onCancel]);

  const warningFallback = (
    <span
      className={`w-11 h-11 rounded-full flex items-center justify-center border ${
        tone === 'danger'
          ? 'bg-[#2c1918] border-[#ef4444]/45 text-[#fca5a5]'
          : 'bg-[#2a2417] border-[#e0a84c]/50 text-[#f5c76e]'
      }`}
    >
      <AlertTriangle className="w-5 h-5" />
    </span>
  );

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(8, 11, 10, 0.82)' }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <Panel variant="modal" className="w-full max-w-[420px] p-6 flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <UiEmblem
            id="ui_emblem_warning_seal"
            size={44}
            fallback={warningFallback}
            className="mt-0.5"
          />
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-modal-title"
              className="font-display text-lg font-bold text-[#f5eedc] leading-snug"
            >
              {title}
            </h2>
            <p
              id="confirm-modal-desc"
              className="text-xs text-[#c5bfb0] leading-relaxed mt-1.5"
            >
              {description}
            </p>
          </div>
        </div>

        <UiDivider />

        <div className="flex items-center justify-end gap-2.5">
          <ActionButton
            ref={cancelBtnRef}
            variant="secondary"
            onClick={onCancel}
          >
            {cancelLabel}
          </ActionButton>
          <ActionButton
            variant={tone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
          >
            {confirmLabel}
          </ActionButton>
        </div>
      </Panel>
    </div>
  );
}
