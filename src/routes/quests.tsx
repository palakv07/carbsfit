import { createFileRoute } from "@tanstack/react-router";
import { Flame, Trophy, Check } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { QuestList } from "@/components/QuestList";
import { titleForLevel, useGame } from "@/lib/store";

export const Route = createFileRoute("/quests")({
  head: () => ({ meta: [{ title: "Quests & Achievements — CarbsFit" }] }),
  component: QuestsPage,
});

function QuestsPage() {
  const game = useGame();
  const doneCount = game.quests.filter((q) => q.done).length;

  return (
    <MobileShell>
      <AppHeader
        eyebrow="Consistency"
        title="Quests & XP"
        subtitle={`Level ${game.level} · ${titleForLevel(game.level)}`}
      />

      <main className="px-5 mt-3 space-y-5">
        <section className="card-soft rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Total XP
              </p>
              <p className="text-3xl font-bold text-foreground tabular-nums mt-0.5">
                {game.xp.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {game.xpToNext} XP to Level {game.level + 1}
              </p>
            </div>
            <div className="w-14 h-14 rounded-2xl bg-[var(--lavender-soft)] text-[var(--lavender-ink)] flex items-center justify-center">
              <Trophy className="w-7 h-7" />
            </div>
          </div>
          <div className="mt-4 h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--lavender)] transition-all duration-500"
              style={{ width: `${game.levelPct}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4">
            <MiniPill label="Today" value={`${doneCount}/${game.quests.length}`} />
            <MiniPill label="This week" value={`${game.weeklyXp} XP`} />
            <MiniPill label="Streak" value={`${game.streak}d`} icon={<Flame className="w-3 h-3 text-[var(--peach-ink)]" />} />
          </div>
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-foreground px-1">Daily Quests</h2>
          <QuestList quests={game.quests} />
        </section>

        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-foreground px-1">Weekly Achievements</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {game.weeklyChallenges.map((c) => (
              <div key={c.id} className="card-soft rounded-2xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-foreground">{c.title}</p>
                  {c.done && (
                    <span className="w-6 h-6 rounded-full bg-[var(--mint-soft)] text-[var(--mint-ink)] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 tabular-nums">
                  {c.value} / {c.target} {c.unit}
                </p>
                <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full ${c.done ? "bg-[var(--mint)]" : "bg-[var(--peach)]"}`}
                    style={{ width: `${Math.min(100, (c.value / c.target) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {game.xpHistory.length > 0 && (
          <section className="card-soft rounded-3xl p-4 space-y-2">
            <h2 className="text-sm font-bold text-foreground">Recent XP Ledger</h2>
            <p className="text-[11px] text-muted-foreground">
              Historical XP is locked and never changes when you edit your goals.
            </p>
            <div className="divide-y divide-border mt-2">
              {game.xpHistory.map((row) => (
                <div key={row.id} className="py-2 flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{row.label}</p>
                    <p className="text-[10px] text-muted-foreground">{row.day}</p>
                  </div>
                  <span className="font-bold text-[var(--mint-ink)] shrink-0">+{row.amount} XP</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </MobileShell>
  );
}

function MiniPill({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-surface-elevated p-2.5 text-center">
      <p className="text-sm font-bold text-foreground inline-flex items-center gap-1 tabular-nums">
        {icon}
        {value}
      </p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
