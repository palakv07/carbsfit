import { Check } from "lucide-react";
import { useLog, type Quest } from "@/lib/store";

export function QuestList({ quests }: { quests: Quest[] }) {
  const log = useLog();
  return (
    <ul className="grid gap-2.5 md:grid-cols-2">
      {quests.map((q) => (
        <li key={q.id} className="card-soft rounded-2xl p-3.5 flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg shrink-0 ${
              q.done
                ? "bg-[var(--mint-soft)] text-[var(--mint-ink)]"
                : "bg-surface-elevated"
            }`}
          >
            {q.done ? <Check className="w-5 h-5" strokeWidth={2.8} /> : q.emoji}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{q.title}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {q.value.toLocaleString()}/{q.target.toLocaleString()} {q.unit} · +{q.reward} XP
            </p>
            <div className="mt-1.5 h-1.5 rounded-full bg-muted overflow-hidden" aria-hidden="true">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  q.done ? "bg-[var(--mint)]" : "bg-[var(--lavender)]"
                }`}
                style={{ width: `${Math.min(100, (q.value / Math.max(1, q.target)) * 100)}%` }}
              />
            </div>
          </div>
          {q.log && !q.done ? (
            <button
              type="button"
              onClick={() => log.mutate({ kind: q.log!.kind, amount: q.log!.amount })}
              disabled={log.isPending}
              aria-label={`${q.log.label} for ${q.title}`}
              className="shrink-0 rounded-xl bg-primary text-primary-foreground text-[11px] font-semibold px-3 py-2 active:scale-95 transition disabled:opacity-50"
            >
              {q.log.label}
            </button>
          ) : (
            <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
              {q.done ? "Done" : q.id === "carbs" ? "Tonight" : "Via Log"}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
