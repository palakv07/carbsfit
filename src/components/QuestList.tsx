import { Check } from "lucide-react";
import { useLog, type Quest } from "@/lib/store";

export function QuestList({ quests }: { quests: Quest[] }) {
  const log = useLog();
  return (
    <ul className="grid gap-2.5 md:grid-cols-2">
      {quests.map((q) => (
        <li key={q.id} className="glass rounded-2xl p-3.5 flex items-center gap-3">
          <span aria-hidden="true" className="w-11 h-11 rounded-xl bg-surface-elevated flex items-center justify-center text-xl">
            {q.done ? <Check className="w-5 h-5 text-neon" /> : q.emoji}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold">{q.title}</p>
            <p className="text-xs text-muted-foreground">
              {q.value.toLocaleString()}/{q.target.toLocaleString()} {q.unit} · +{q.reward} XP
            </p>
            <div className="mt-1.5 h-1.5 rounded-full bg-muted/50 overflow-hidden" aria-hidden="true">
              <div className="h-full bg-gradient-neon rounded-full" style={{ width: `${Math.min(100, (q.value / q.target) * 100)}%` }} />
            </div>
          </div>
          {q.log && !q.done ? (
            <button
              onClick={() => log.mutate({ kind: q.log!.kind, amount: q.log!.amount })}
              disabled={log.isPending}
              aria-label={`${q.log.label} for ${q.title}`}
              className="shrink-0 rounded-xl border border-neon/50 text-neon text-xs font-bold px-2.5 py-2 disabled:opacity-50"
            >
              {q.log.label}
            </button>
          ) : (
            <span className="shrink-0 text-xs text-muted-foreground">
              {q.done ? "Done" : q.id === "carbs" ? "Ends tonight" : "Via Scan"}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
