export default function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'default'
}) {
  const tones = {
    default: 'bg-white border-slate-200 text-slate-900',
    primary: 'bg-white border-slate-200 text-[#0F4C5C]',
    success: 'bg-white border-slate-200 text-[#16A34A]',
    warning: 'bg-white border-amber-200 text-amber-700',
    critical: 'bg-white border-red-200 text-[#DC2626]'
  };

  const iconBg = {
    default: 'bg-slate-100 text-slate-700',
    primary: 'bg-teal-50 text-[#0F4C5C]',
    success: 'bg-emerald-50 text-[#16A34A]',
    warning: 'bg-amber-50 text-[#F59E0B]',
    critical: 'bg-red-50 text-[#DC2626]'
  };

  return (
    <div
      className={`rounded-xl border p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        tones[tone] || tones.default
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] truncate">
            {label}
          </p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </p>
          {subtext && <p className="mt-1 text-xs text-[#64748B] truncate">{subtext}</p>}
        </div>
        {Icon && (
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              iconBg[tone] || iconBg.default
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}
