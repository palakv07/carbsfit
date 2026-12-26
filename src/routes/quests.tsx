import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/MobileShell";
import { Swords } from "lucide-react";
import { useGame } from "@/lib/store";
import { QuestList } from "@/components/QuestList";

export const Route = createFileRoute("/quests")({
  head: () => ({ meta: [{ title: "Quests — CarbsFit" }] }),
  component: QuestsPage,
});

function QuestsPage() {
  const { quests, streak } = useGame();
  const done = quests.filter((q) => q.done);
  const xpToday = done.reduce((n, q) => n + q.reward, 0);

  return (
    <MobileShell>
      <header className="px-5 pt-8">
        <div className="flex items-center gap-2">
          <Swords className="w-5 h-5 text-neon" />
          <span className="text-xs font-semibold tracking-widest uppercase text-neon">Daily</span>
        </div>
        <h1 className="text-3xl font-bold mt-1">Today's Quests</h1>
        <p className="text-sm text-muted-foreground mt-1">Use the Log buttons to record progress and earn XP</p>
      </header>

      <div className="px-5 mt-5 grid grid-cols-3 gap-2">
        <Stat label="Done" value={`${done.length}/${quests.length}`} />
        <Stat label="Quest XP" value={xpToday.toString()} highlight />
        <Stat label="Streak" value={`🔥 ${streak}`} />
      </div>

      <main className="px-5 mt-5">
        <QuestList quests={quests} />
      </main>
    </MobileShell>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="glass rounded-2xl p-3 text-center">
      <p className={`text-lg font-bold ${highlight ? "text-neon" : ""}`}>{value}</p>
      <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-0.5">{label}</p>
    </div>
  );
}
