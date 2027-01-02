export function NutritionProgressRing({
  consumed,
  target,
  size = 148,
  strokeWidth = 12,
  label = "Remaining",
  color = "var(--lavender)",
}: {
  consumed: number;
  target: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  color?: string;
}) {
  const safeTarget = Math.max(1, target);
  const ratio = Math.min(1, Math.max(0, consumed / safeTarget));
  const remaining = Math.round(safeTarget - consumed);
  const over = remaining < 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(consumed)}
      aria-valuemin={0}
      aria-valuemax={Math.round(safeTarget)}
      aria-label={`${Math.round(consumed)} of ${Math.round(safeTarget)} kcal`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--muted)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={over ? "var(--peach)" : color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-[28px] font-bold leading-none text-foreground tabular-nums">
          {Math.abs(remaining).toLocaleString()}
        </span>
        <span className="text-[11px] font-medium text-muted-foreground mt-1">
          {over ? "kcal over" : `${label} kcal`}
        </span>
      </div>
    </div>
  );
}
