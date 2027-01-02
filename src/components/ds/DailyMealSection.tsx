import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { MealCard, type MealItem } from "./MealCard";
import type { MealType } from "@/lib/store";

const META: Record<MealType, { label: string; emoji: string; badgeBg: string }> = {
  breakfast: { label: "Breakfast", emoji: "🌅", badgeBg: "bg-[var(--peach-soft)]" },
  lunch: { label: "Lunch", emoji: "☀️", badgeBg: "bg-[var(--mint-soft)]" },
  dinner: { label: "Dinner", emoji: "🌙", badgeBg: "bg-[var(--lavender-soft)]" },
  snack: { label: "Snacks", emoji: "🍓", badgeBg: "bg-[var(--sky-soft)]" },
};

export function DailyMealSection({
  mealType,
  meals,
  onAdd,
  onEdit,
  onDelete,
}: {
  mealType: MealType;
  meals: MealItem[];
  onAdd?: () => void;
  onEdit?: (m: MealItem) => void;
  onDelete?: (m: MealItem) => void;
}) {
  const meta = META[mealType];
  const totalKcal = meals.reduce((sum, m) => sum + (m.calories || 0), 0);

  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-8 h-8 rounded-xl ${meta.badgeBg} flex items-center justify-center text-base`}
            aria-hidden="true"
          >
            {meta.emoji}
          </span>
          <div>
            <h3 className="text-sm font-bold text-foreground leading-tight">{meta.label}</h3>
            <p className="text-[11px] text-muted-foreground">
              {meals.length > 0 ? `${totalKcal.toLocaleString()} kcal · ${meals.length} item${meals.length > 1 ? "s" : ""}` : "Not logged yet"}
            </p>
          </div>
        </div>
        {onAdd ? (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Add ${meta.label}`}
            className="w-8 h-8 rounded-full bg-surface-elevated text-foreground hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition"
          >
            <Plus className="w-4 h-4" />
          </button>
        ) : (
          <Link
            to="/scan"
            search={{ mealType }}
            aria-label={`Add ${meta.label}`}
            className="w-8 h-8 rounded-full bg-surface-elevated text-foreground hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition"
          >
            <Plus className="w-4 h-4" />
          </Link>
        )}
      </div>

      {meals.length > 0 && (
        <div className="space-y-2">
          {meals.map((m) => (
            <MealCard key={m.id} meal={m} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      )}
    </section>
  );
}
