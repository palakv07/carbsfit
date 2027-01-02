import { Clock, Plus, Sparkles } from "lucide-react";

export type Recipe = {
  id: string;
  slug: string | null;
  title: string;
  description: string | null;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  image_url: string | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  prep_time_min: number;
  servings_default: number;
  serving_unit: string;
  ingredients: string[];
  instructions: string[];
  dietary_tags: string[];
  is_ai_estimate: boolean;
  is_curated: boolean;
};

const mealBg: Record<string, string> = {
  breakfast: "bg-[var(--peach-soft)]",
  lunch: "bg-[var(--mint-soft)]",
  dinner: "bg-[var(--lavender-soft)]",
  snack: "bg-[var(--sky-soft)]",
};

const mealEmoji: Record<string, string> = {
  breakfast: "🥣",
  lunch: "🥗",
  dinner: "🍲",
  snack: "🍎",
};

const slugImages: Record<string, string> = {
  "masala-oats-bowl": "/images/meals/breakfast.jpg",
  "moong-dal-chilla-paneer": "/images/meals/breakfast.jpg",
  "greek-yogurt-berry-parfait": "/images/meals/breakfast.jpg",
  "paneer-tikka-quinoa-bowl": "/images/meals/lunch.jpg",
  "dal-tadka-roti-salad": "/images/meals/lunch.jpg",
  "grilled-chicken-brown-rice": "/images/meals/lunch.jpg",
  "chana-palak-bowl": "/images/meals/dinner.jpg",
  "egg-bhurji-multigrain-toast": "/images/meals/dinner.jpg",
  "lemon-herb-fish-veggies": "/images/meals/dinner.jpg",
  "roasted-makhana-trail-mix": "/images/meals/snack.jpg",
  "sprouts-chaat-cup": "/images/meals/snack.jpg",
  "apple-peanut-butter-bites": "/images/meals/snack.jpg",
};

export function RecipeImage({
  recipe,
  className = "h-36 w-full",
}: {
  recipe: Pick<Recipe, "image_url" | "title" | "meal_type"> & { slug?: string | null };
  className?: string;
}) {
  const src =
    recipe.image_url ||
    (recipe.slug ? slugImages[recipe.slug] : null) ||
    `/images/meals/${recipe.meal_type}.jpg`;

  if (src) {
    return (
      <img
        src={src}
        alt={recipe.title}
        className={`${className} object-cover bg-surface-elevated`}
        loading="lazy"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    );
  }
  return (
    <div
      className={`${className} ${mealBg[recipe.meal_type] ?? "bg-surface-elevated"} flex items-center justify-center text-5xl`}
      aria-hidden="true"
    >
      {mealEmoji[recipe.meal_type] ?? "🍽️"}
    </div>
  );
}

export function RecipeCard({
  recipe,
  onSelect,
  onQuickAdd,
}: {
  recipe: Recipe;
  onSelect: (r: Recipe) => void;
  onQuickAdd?: (r: Recipe) => void;
}) {
  return (
    <article className="card-soft rounded-3xl overflow-hidden flex flex-col">
      <button
        type="button"
        onClick={() => onSelect(recipe)}
        className="text-left block w-full relative"
      >
        <RecipeImage recipe={recipe} className="h-36 w-full" />
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-full bg-surface/90 backdrop-blur-xs text-[10px] font-semibold capitalize text-foreground">
            {recipe.meal_type}
          </span>
          {recipe.is_ai_estimate && (
            <span className="px-2 py-1 rounded-full bg-[var(--lavender-soft)]/95 text-[10px] font-semibold text-[var(--lavender-ink)] inline-flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5" /> AI est.
            </span>
          )}
        </div>
        <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-primary/90 text-primary-foreground text-[11px] font-bold">
          {recipe.calories} kcal
        </span>
      </button>

      <div className="p-3.5 flex-1 flex flex-col">
        <button type="button" onClick={() => onSelect(recipe)} className="text-left">
          <h3 className="text-sm font-bold text-foreground leading-snug line-clamp-2">
            {recipe.title}
          </h3>
        </button>

        <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-1.5">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> {recipe.prep_time_min}m
          </span>
          <span>·</span>
          <span>{recipe.protein}g P</span>
          <span>·</span>
          <span>{recipe.carbs}g C</span>
          <span>·</span>
          <span>{recipe.fat}g F</span>
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1 min-w-0">
            {recipe.dietary_tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-surface-elevated text-muted-foreground capitalize"
              >
                {tag}
              </span>
            ))}
          </div>
          {onQuickAdd && (
            <button
              type="button"
              onClick={() => onQuickAdd(recipe)}
              aria-label={`Add ${recipe.title} to meal plan`}
              className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 active:scale-95 transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
