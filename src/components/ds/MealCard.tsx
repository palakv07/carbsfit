import { Pencil, Trash2, Sparkles } from "lucide-react";

export type MealItem = {
  id: string;
  day: string;
  name: string;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  portion: string | null;
  score: string;
  meal_type?: string;
  servings?: number;
  image_url?: string | null;
  is_ai_estimate?: boolean;
  created_at?: string;
};

const gradeStyles: Record<string, string> = {
  A: "bg-[var(--mint-soft)] text-[var(--mint-ink)]",
  B: "bg-[var(--sky-soft)] text-[var(--sky-ink)]",
  C: "bg-[var(--peach-soft)] text-[var(--peach-ink)]",
};

const mealEmoji: Record<string, string> = {
  breakfast: "🥣",
  lunch: "🥗",
  dinner: "🍲",
  snack: "🍎",
};

export function MealCard({
  meal,
  onEdit,
  onDelete,
}: {
  meal: MealItem;
  onEdit?: (m: MealItem) => void;
  onDelete?: (m: MealItem) => void;
}) {
  const gradeClass = gradeStyles[meal.score] ?? gradeStyles.B;
  return (
    <div className="card-soft rounded-2xl p-3 flex items-center gap-3">
      {meal.image_url ? (
        <img
          src={meal.image_url}
          alt={meal.name}
          className="w-13 h-13 rounded-2xl object-cover shrink-0 bg-surface-elevated"
          loading="lazy"
        />
      ) : (
        <div
          className={`w-13 h-13 rounded-2xl flex items-center justify-center text-xl shrink-0 ${gradeClass}`}
          aria-hidden="true"
        >
          {mealEmoji[meal.meal_type ?? "snack"] ?? "🍽️"}
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-semibold text-foreground truncate">{meal.name}</p>
          {meal.is_ai_estimate && (
            <span
              title="AI nutrition estimate"
              className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--lavender-soft)] text-[var(--lavender-ink)] shrink-0"
            >
              <Sparkles className="w-2.5 h-2.5" /> Est.
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 truncate">
          <span className="font-semibold text-foreground">{meal.calories} kcal</span> ·{" "}
          {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
        </p>
        {meal.portion && (
          <p className="text-[11px] text-muted-foreground truncate">{meal.portion}</p>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <span
          aria-label={`Nutrition grade ${meal.score}`}
          className={`w-7 h-7 rounded-xl text-xs font-bold flex items-center justify-center ${gradeClass}`}
        >
          {meal.score}
        </span>
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(meal)}
            aria-label={`Edit ${meal.name}`}
            className="w-8 h-8 rounded-xl bg-surface-elevated text-muted-foreground hover:text-foreground flex items-center justify-center"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(meal)}
            aria-label={`Remove ${meal.name}`}
            className="w-8 h-8 rounded-xl bg-surface-elevated text-muted-foreground hover:text-destructive flex items-center justify-center"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
