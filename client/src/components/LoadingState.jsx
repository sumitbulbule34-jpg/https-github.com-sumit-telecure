export default function LoadingState({ rows = 3, label }) {
  return (
    <div
      className="space-y-3"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={label || 'Loading content'}
    >
      {label && <p className="text-xs font-medium text-[#64748B]">{label}</p>}
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <div className="h-5 w-16 bg-slate-200 rounded-full" />
              <div className="h-5 w-24 bg-slate-200 rounded-full" />
            </div>
            <div className="h-4 w-20 bg-slate-200 rounded" />
          </div>
          <div className="h-4 w-3/4 bg-slate-200 rounded" />
          <div className="h-3 w-1/2 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
  );
}
