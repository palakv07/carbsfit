export type MacroTone = "lavender" | "peach" | "mint" | "sky";

const toneStyles: Record<MacroTone, { soft: string; bar: string; ink: string }> = {
  lavender: {
    soft: "bg-[var(--lavender-soft)]",
    bar: "bg-[var(--lavender)]",
    ink: "text-[var(--lavender-ink)]",
  },
  peach: {
    soft: "bg-[var(--peach-soft)]",
    bar: "bg-[var(--peach)]",
    ink: "text-[var(--peach-ink)]",
  },
  mint: {
    soft: "bg-[var(--mint-soft)]",
    bar: "bg-[var(--mint)]",
    ink: "text-[var(--mint-ink)]",
  },
  sky: {
    soft: "bg-[var(--sky-soft)]",
    bar: "bg-[var(--sky)]",
    ink: "text-[var(--sky-ink)]",
  },
};

export function MacroProgressCard({
  label,
  consumed,
  target,
  unit = "g",
  tone,
}: {
  label: string;
  consumed: number;
  target: number;
  unit?: string;
  tone: MacroTone;
}) {
  const s = toneStyles[tone];
  const pct = Math.min(100, Math.max(0, (consumed / Math.max(1, target)) * 100));
  return (
    <div className={`${s.soft} rounded-2xl p-3.5 min-w-0`}>
      <p className={`text-[11px] font-semibold ${s.ink}`}>{label}</p>
      <p className="text-base font-bold text-foreground mt-1 tabular-nums truncate">
        {Math.round(consumed)}
        <span className="text-xs font-medium text-muted-foreground">
          /{Math.round(target)}
          {unit}
        </span>
      </p>
      <div className="mt-2 h-1.5 w-full rounded-full bg-surface/80 overflow-hidden">
        <div
          className={`h-full rounded-full ${s.bar} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
