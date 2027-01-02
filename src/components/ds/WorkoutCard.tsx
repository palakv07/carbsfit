import { Check, Pause, Play, Plus, RotateCcw } from "lucide-react";

const intensityStyles: Record<string, string> = {
  High: "bg-[var(--peach-soft)] text-[var(--peach-ink)]",
  Medium: "bg-[var(--lavender-soft)] text-[var(--lavender-ink)]",
  Low: "bg-[var(--mint-soft)] text-[var(--mint-ink)]",
};

export function WorkoutCard({
  name,
  emoji,
  reason,
  durationMin,
  intensity,
  done,
  running,
  remainingSec,
  totalSec,
  xpReward,
  onToggleDone,
  onToggleTimer,
  onResetTimer,
  onAdd15,
}: {
  name: string;
  emoji: string;
  reason: string;
  durationMin: number;
  intensity: "Low" | "Medium" | "High";
  done: boolean;
  running: boolean;
  remainingSec: number;
  totalSec: number;
  xpReward: number;
  onToggleDone: () => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onAdd15: () => void;
}) {
  const pct = totalSec > 0 ? Math.min(100, ((totalSec - remainingSec) / totalSec) * 100) : 0;
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const ss = String(remainingSec % 60).padStart(2, "0");

  return (
    <div className={`card-soft rounded-3xl p-4 transition ${done ? "opacity-75" : ""}`}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggleDone}
          aria-label={done ? `Mark ${name} incomplete` : `Mark ${name} complete`}
          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 active:scale-95 transition ${
            done ? "bg-[var(--mint-soft)] text-[var(--mint-ink)]" : "bg-surface-elevated"
          }`}
        >
          {done ? <Check className="w-6 h-6" strokeWidth={2.8} /> : emoji}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className={`text-sm font-bold leading-snug ${done ? "line-through text-muted-foreground" : "text-foreground"}`}>
              {name}
            </h3>
            <span className="text-[11px] font-bold text-[var(--mint-ink)] bg-[var(--mint-soft)] px-2 py-0.5 rounded-full shrink-0">
              +{xpReward} XP
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{reason}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${intensityStyles[intensity] ?? intensityStyles.Medium}`}>
              {intensity}
            </span>
            <span className="text-[11px] text-muted-foreground">{durationMin} min</span>
          </div>
        </div>
      </div>

      {!done && (
        <div className="mt-3.5 pt-3 border-t border-border">
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-[var(--lavender)] rounded-full transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="font-mono text-lg font-bold text-foreground tabular-nums">
              {mm}:{ss}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onAdd15}
                aria-label="Add 15 seconds"
                className="h-9 px-2.5 rounded-xl bg-surface-elevated text-[11px] font-semibold text-foreground inline-flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> 15s
              </button>
              <button
                type="button"
                onClick={onResetTimer}
                aria-label="Reset timer"
                className="h-9 w-9 rounded-xl bg-surface-elevated text-foreground flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleTimer}
                disabled={remainingSec === 0}
                className="h-9 px-3.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {running ? (
                  <>
                    <Pause className="w-3.5 h-3.5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> {remainingSec < totalSec ? "Resume" : "Start"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
