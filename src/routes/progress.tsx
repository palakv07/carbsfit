import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Scale, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { ProgressChart } from "@/components/ds/ProgressChart";
import { EmptyState } from "@/components/ds/States";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { dayKey, useGame } from "@/lib/store";
import { formatWeight, kgToLbs, lbsToKg } from "@/lib/targets";

export const Route = createFileRoute("/progress")({
  head: () => ({ meta: [{ title: "Progress — CarbsFit" }] }),
  component: ProgressPage,
});

function ProgressPage() {
  const { user, profile, refreshProfile } = useAuth();
  const qc = useQueryClient();
  const game = useGame();
  const [weightInput, setWeightInput] = useState("");
  const [saving, setSaving] = useState(false);

  const unit = profile?.weight_unit === "lbs" ? "lbs" : "kg";

  const weightQuery = useQuery({
    queryKey: ["weight_logs", user?.id],
    enabled: !!user,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weight_logs")
        .select("id, day, weight_kg, note")
        .order("day", { ascending: true })
        .limit(90);
      if (error) return null; // Migration optional
      return data as { id: string; day: string; weight_kg: number; note: string | null }[];
    },
  });

  const logWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(weightInput);
    if (!Number.isFinite(num) || num <= 0) {
      toast.error("Please enter a valid weight.");
      return;
    }
    const kg = unit === "lbs" ? lbsToKg(num) : Math.round(num * 10) / 10;
    if (kg < 25 || kg > 300) {
      toast.error("Please enter a realistic body weight (25–300 kg).");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("weight_logs")
        .upsert({ day: dayKey(), weight_kg: kg }, { onConflict: "user_id,day" });
      if (error) throw error;
      await supabase.from("profiles").update({ weight_kg: kg }).eq("id", user!.id);
      toast.success("Weight check-in saved");
      setWeightInput("");
      await Promise.all([refreshProfile(), qc.invalidateQueries({ queryKey: ["weight_logs"] })]);
    } catch (err) {
      toast.error(
        err instanceof Error && /does not exist|schema cache/i.test(err.message)
          ? "Apply the latest Supabase migration to enable weight history."
          : err instanceof Error
            ? err.message
            : "Could not save weight.",
      );
    } finally {
      setSaving(false);
    }
  };

  const weightChartData = (weightQuery.data ?? []).map((row) => ({
    label: new Date(`${row.day}T12:00:00`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    weight: unit === "lbs" ? kgToLbs(Number(row.weight_kg)) : Number(row.weight_kg),
  }));

  const avgCalories = Math.round(
    game.week.reduce((s, d) => s + d.calories, 0) / Math.max(1, game.week.filter((d) => d.calories > 0).length),
  );
  const totalWorkoutMin = game.week.reduce((s, d) => s + d.workout, 0);
  const avgWater =
    Math.round(
      (game.week.reduce((s, d) => s + d.water, 0) / 7) * 10,
    ) / 10;

  return (
    <MobileShell>
      <AppHeader
        eyebrow="Trends"
        title="Progress"
        subtitle="Real data from your daily logs"
        backTo="/"
      />

      <main className="px-5 mt-3 space-y-4">
        {/* Weekly summary strip */}
        <section className="grid grid-cols-3 gap-2.5">
          <SummaryCard
            label="Avg kcal"
            value={avgCalories > 0 ? avgCalories.toLocaleString() : "—"}
            bg="bg-[var(--lavender-soft)]"
            ink="text-[var(--lavender-ink)]"
          />
          <SummaryCard
            label="7d Workout"
            value={`${totalWorkoutMin}m`}
            bg="bg-[var(--mint-soft)]"
            ink="text-[var(--mint-ink)]"
          />
          <SummaryCard
            label="Avg Water"
            value={`${avgWater}L`}
            bg="bg-[var(--sky-soft)]"
            ink="text-[var(--sky-ink)]"
          />
        </section>

        {/* Weight check-in */}
        <section className="card-soft rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-[var(--lavender-ink)]" />
              <h2 className="text-sm font-bold text-foreground">Weight Check-in</h2>
            </div>
            <span className="text-xs font-semibold text-muted-foreground">
              Current: {formatWeight(profile?.weight_kg, unit)}
            </span>
          </div>
          <form onSubmit={(e) => void logWeight(e)} className="flex gap-2">
            <input
              type="number"
              step="0.1"
              min="20"
              max="660"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={`Today's weight (${unit})`}
              aria-label={`Weight in ${unit}`}
              className="flex-1 rounded-2xl bg-surface-elevated px-4 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--lavender)]"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-2xl bg-primary text-primary-foreground px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Log
            </button>
          </form>
        </section>

        {weightChartData.length > 0 ? (
          <ProgressChart
            title="Weight Trend"
            subtitle={`Logged check-ins (${unit})`}
            data={weightChartData}
            dataKey="weight"
            color="#B9A2FA"
            variant="line"
            unit={unit}
          />
        ) : (
          <EmptyState
            icon={<Scale className="w-5 h-5" />}
            title="No weight history yet"
            description="Record your first check-in above to visualize your weight trend over time."
          />
        )}

        <ProgressChart
          title="Calories (Last 7 Days)"
          subtitle={`Goal: ${game.targets.calories.toLocaleString()} kcal/day`}
          data={game.week}
          dataKey="calories"
          color="#B9A2FA"
          variant="bar"
          unit="kcal"
        />

        <ProgressChart
          title="Hydration (Last 7 Days)"
          subtitle={`Goal: ${game.targets.water} L/day`}
          data={game.week}
          dataKey="water"
          color="#A9DDEB"
          variant="bar"
          unit="L"
        />

        <ProgressChart
          title="Workout Minutes (Last 7 Days)"
          subtitle={`Goal: ${game.targets.workoutMin} min/day`}
          data={game.week}
          dataKey="workout"
          color="#A9E5BC"
          variant="bar"
          unit="min"
        />
      </main>
    </MobileShell>
  );
}

function SummaryCard({
  label,
  value,
  bg,
  ink,
}: {
  label: string;
  value: string;
  bg: string;
  ink: string;
}) {
  return (
    <div className={`${bg} rounded-2xl p-3 text-center`}>
      <p className="text-lg font-bold text-foreground tabular-nums">{value}</p>
      <p className={`text-[10px] font-semibold mt-0.5 ${ink}`}>{label}</p>
    </div>
  );
}
