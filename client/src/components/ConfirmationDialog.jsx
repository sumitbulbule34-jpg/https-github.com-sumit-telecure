import Modal from './Modal';

export default function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  busyLabel = 'Processing...',
  tone = 'primary',
  busy = false
}) {
  const btnCls =
    tone === 'critical'
      ? 'bg-[#DC2626] hover:bg-red-700 text-white'
      : 'bg-[#0F4C5C] hover:bg-[#164E63] text-white';

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-5">
        <p className="text-sm text-[#334155] leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition disabled:opacity-50 ${btnCls}`}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
