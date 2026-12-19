import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  headerTone = 'default',
  children
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const headerCls =
    headerTone === 'critical'
      ? 'bg-[#DC2626] text-white border-b border-red-700'
      : headerTone === 'teal'
      ? 'bg-[#0F4C5C] text-white border-b border-[#164E63]'
      : 'bg-white text-slate-900 border-b border-[#E2E8F0]';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`modal-enter bg-white rounded-xl border border-[#E2E8F0] shadow-xl w-full ${maxWidth} overflow-hidden my-auto`}
      >
        {(title || onClose) && (
          <div className={`px-5 py-4 flex items-start justify-between gap-4 ${headerCls}`}>
            <div>
              {title && <h2 className="text-base sm:text-lg font-bold leading-snug">{title}</h2>}
              {subtitle && (
                <p
                  className={`text-xs mt-0.5 ${
                    headerTone === 'default' ? 'text-[#64748B]' : 'text-white/85'
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className={`p-1.5 rounded-lg transition ${
                  headerTone === 'default'
                    ? 'hover:bg-slate-100 text-slate-500'
                    : 'hover:bg-white/15 text-white'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
