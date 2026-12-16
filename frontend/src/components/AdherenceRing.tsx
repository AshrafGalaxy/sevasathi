interface Props {
  taken: number;
  missed: number;
  total: number;
}

export function AdherenceRing({ taken, missed, total }: Props) {
  const safeTotal = Math.max(total, 1);
  const takenPct = Math.round((taken / safeTotal) * 100);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const takenDash = (taken / safeTotal) * circumference;
  const missedDash = (missed / safeTotal) * circumference;

  return (
    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="7"
        />
        {missed > 0 && (
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="7"
            strokeDasharray={`${missedDash} ${circumference}`}
            strokeDashoffset={-takenDash}
            strokeLinecap="round"
          />
        )}
        {taken > 0 && (
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="#10b981"
            strokeWidth="7"
            strokeDasharray={`${takenDash} ${circumference}`}
            strokeLinecap="round"
          />
        )}
      </svg>
      <span className="absolute text-xs font-black text-slate-900">{takenPct}%</span>
    </div>
  );
}
