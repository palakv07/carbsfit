import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Clock,
  Minus,
  Plus,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { FoodSearch } from "@/components/ds/FoodSearch";
import { RecipeCard, RecipeImage, type Recipe } from "@/components/ds/RecipeCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/ds/States";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { dayKey, syncXpSafe, useGame, type MealType } from "@/lib/store";
import { estimateNutritionScore } from "@/lib/targets";

export const Route = createFileRoute("/meals")({
  head: () => ({ meta: [{ title: "Meal Planner — CarbsFit" }] }),
  component: MealsPage,
});

type PlanEntry = {
  id: string;
  day: string;
  meal_type: MealType;
  recipe_id: string;
  servings: number;
  logged_meal_id: string | null;
  recipe?: Recipe;
};

const FILTERS: { id: "all" | MealType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snacks" },
];

function MealsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { targets } = useGame();
  const today = dayKey();

  const [tab, setTab] = useState<"discover" | "plan">("discover");
  const [filter, setFilter] = useState<"all" | MealType>("all");
  const [search, setSearch] = useState("");
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [servingQty, setServingQty] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const recipesQuery = useQuery({
    queryKey: ["recipes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recipes")
        .select("*")
        .order("meal_type", { ascending: true })
        .order("title", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((r) => ({
        ...r,
        ingredients: Array.isArray(r.ingredients) ? (r.ingredients as string[]) : [],
        instructions: Array.isArray(r.instructions) ? (r.instructions as string[]) : [],
        dietary_tags: Array.isArray(r.dietary_tags) ? r.dietary_tags : [],
      })) as Recipe[];
    },
  });

  const planQuery = useQuery({
    queryKey: ["meal_plan", user?.id, today],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("meal_plan_entries")
        .select("id, day, meal_type, recipe_id, servings, logged_meal_id")
        .eq("day", today)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as PlanEntry[];
    },
  });

  const recipeMap = useMemo(
    () => new Map((recipesQuery.data ?? []).map((r) => [r.id, r])),
    [recipesQuery.data],
  );

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (recipesQuery.data ?? []).filter((r) => {
      if (filter !== "all" && r.meal_type !== filter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q) ||
        r.dietary_tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [recipesQuery.data, filter, search]);

  const planItems = useMemo(
    () =>
      (planQuery.data ?? [])
        .map((e) => ({ ...e, recipe: recipeMap.get(e.recipe_id) }))
        .filter((e) => Boolean(e.recipe)),
    [planQuery.data, recipeMap],
  );

  const planTotals = useMemo(
    () =>
      planItems.reduce(
        (acc, item) => {
          const r = item.recipe!;
          const s = Number(item.servings) || 1;
          return {
            calories: acc.calories + Math.round(r.calories * s),
            protein: acc.protein + Math.round(r.protein * s),
            carbs: acc.carbs + Math.round(r.carbs * s),
            fat: acc.fat + Math.round(r.fat * s),
          };
        },
        { calories: 0, protein: 0, carbs: 0, fat: 0 },
      ),
    [planItems],
  );

  const addToPlan = async (recipe: Recipe, servings = 1, alsoLog = false) => {
    if (busyId) return;
    setBusyId(recipe.id);
    try {
      let loggedMealId: string | null = null;
      if (alsoLog) {
        const cal = Math.round(recipe.calories * servings);
        const pro = Math.round(recipe.protein * servings);
        const carb = Math.round(recipe.carbs * servings);
        const fat = Math.round(recipe.fat * servings);
        const fiber = Math.round(recipe.fiber * servings);
        const { data: inserted, error: mealErr } = await supabase
          .from("meals")
          .insert({
            day: today,
            name: recipe.title,
            meal_type: recipe.meal_type,
            portion: `${servings} × ${recipe.serving_unit}`,
            servings,
            calories: cal,
            protein: pro,
            carbs: carb,
            fat,
            fiber,
            recipe_id: recipe.id,
            image_url: recipe.image_url || `/images/meals/${recipe.meal_type}.jpg`,
            is_ai_estimate: recipe.is_ai_estimate,
            score: estimateNutritionScore({ calories: cal, protein: pro, carbs: carb, fat, fiber }),
          })
          .select("id")
          .single();
        if (mealErr) throw mealErr;
        loggedMealId = inserted?.id ?? null;
        await syncXpSafe(today);
      }

      const { error } = await supabase.from("meal_plan_entries").insert({
        day: today,
        meal_type: recipe.meal_type,
        recipe_id: recipe.id,
        servings,
        logged_meal_id: loggedMealId,
      });
      if (error) throw error;

      toast.success(alsoLog ? "Added to plan & food diary" : "Added to today's meal plan");
      setSelectedRecipe(null);
      setServingQty(1);
      await qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update meal plan.");
    } finally {
      setBusyId(null);
    }
  };

  const updateServings = async (entry: PlanEntry, delta: number) => {
    const next = Math.max(0.5, Math.min(10, Math.round((Number(entry.servings) + delta) * 2) / 2));
    const { error } = await supabase
      .from("meal_plan_entries")
      .update({ servings: next })
      .eq("id", entry.id);
    if (error) return toast.error("Could not update serving size.");
    await qc.invalidateQueries({ queryKey: ["meal_plan"] });
  };

  const logPlanEntryToDiary = async (entry: PlanEntry) => {
    const r = entry.recipe;
    if (!r || entry.logged_meal_id || busyId) return;
    setBusyId(entry.id);
    try {
      const s = Number(entry.servings) || 1;
      const cal = Math.round(r.calories * s);
      const pro = Math.round(r.protein * s);
      const carb = Math.round(r.carbs * s);
      const fat = Math.round(r.fat * s);
      const fiber = Math.round(r.fiber * s);
      const { data: inserted, error: mealErr } = await supabase
        .from("meals")
        .insert({
          day: today,
          name: r.title,
          meal_type: entry.meal_type,
          portion: `${s} × ${r.serving_unit}`,
          servings: s,
          calories: cal,
          protein: pro,
          carbs: carb,
          fat,
          fiber,
          recipe_id: r.id,
          image_url: r.image_url || `/images/meals/${r.meal_type}.jpg`,
          is_ai_estimate: r.is_ai_estimate,
          score: estimateNutritionScore({ calories: cal, protein: pro, carbs: carb, fat, fiber }),
        })
        .select("id")
        .single();
      if (mealErr) throw mealErr;

      await supabase
        .from("meal_plan_entries")
        .update({ logged_meal_id: inserted.id })
        .eq("id", entry.id);
      await syncXpSafe(today);
      toast.success("Logged to today's food diary");
      await qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not log meal.");
    } finally {
      setBusyId(null);
    }
  };

  const removePlanEntry = async (id: string) => {
    const { error } = await supabase.from("meal_plan_entries").delete().eq("id", id);
    if (error) return toast.error("Could not remove recipe.");
    toast.success("Removed from plan");
    await qc.invalidateQueries({ queryKey: ["meal_plan"] });
  };

  const migrationMissing =
    recipesQuery.error && /relation .* does not exist|schema cache/i.test(String(recipesQuery.error.message));

  return (
    <MobileShell>
      <AppHeader
        eyebrow="Meal Planning"
        title="Recipes & Plan"
        subtitle={`Daily target: ${targets.calories.toLocaleString()} kcal`}
      />

      <main className="px-5 mt-3 space-y-4">
        {/* Segmented control */}
        <div className="bg-muted p-1 rounded-2xl grid grid-cols-2">
          <button
            type="button"
            onClick={() => setTab("discover")}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              tab === "discover"
                ? "bg-surface text-foreground shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            Browse Recipes
          </button>
          <button
            type="button"
            onClick={() => setTab("plan")}
            className={`py-2.5 rounded-xl text-xs font-bold transition ${
              tab === "plan" ? "bg-surface text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            Today's Plan ({planItems.length})
          </button>
        </div>

        {recipesQuery.isLoading ? (
          <LoadingState label="Loading recipes…" />
        ) : recipesQuery.isError ? (
          <ErrorState
            title={migrationMissing ? "Meal planner database setup needed" : "Could not load recipes"}
            message={
              migrationMissing
                ? "Apply supabase/migrations/20270102000000_refactor_schema.sql in your Supabase SQL Editor to enable the curated recipe catalog and meal plans."
                : recipesQuery.error.message
            }
            onRetry={() => void recipesQuery.refetch()}
          />
        ) : tab === "discover" ? (
          <>
            <FoodSearch value={search} onChange={setSearch} />
            <div className="flex gap-2 overflow-x-auto pb-1">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    filter === f.id
                      ? "bg-primary text-primary-foreground"
                      : "card-soft text-muted-foreground"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredRecipes.length === 0 ? (
              <EmptyState
                icon={<UtensilsCrossed className="w-5 h-5" />}
                title="No matching recipes"
                description="Try clearing your search filter or picking another meal type."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredRecipes.map((r) => (
                  <RecipeCard
                    key={r.id}
                    recipe={r}
                    onSelect={(item) => {
                      setServingQty(1);
                      setSelectedRecipe(item);
                    }}
                    onQuickAdd={(item) => void addToPlan(item, 1, false)}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="card-soft rounded-3xl p-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Planned Total
              </p>
              <div className="flex items-baseline justify-between mt-1">
                <p className="text-2xl font-bold text-foreground tabular-nums">
                  {planTotals.calories.toLocaleString()}{" "}
                  <span className="text-xs font-medium text-muted-foreground">
                    / {targets.calories.toLocaleString()} kcal
                  </span>
                </p>
                <p className="text-xs font-semibold text-muted-foreground">
                  {planTotals.protein}g P · {planTotals.carbs}g C · {planTotals.fat}g F
                </p>
              </div>
            </div>

            {planItems.length === 0 ? (
              <EmptyState
                icon={<UtensilsCrossed className="w-5 h-5" />}
                title="Nothing planned for today"
                description="Browse balanced breakfast, lunch, dinner, and snack recipes to build your day."
                action={
                  <button
                    type="button"
                    onClick={() => setTab("discover")}
                    className="rounded-2xl bg-primary text-primary-foreground px-5 py-2.5 text-xs font-semibold"
                  >
                    Browse recipes
                  </button>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {planItems.map((entry) => {
                  const r = entry.recipe!;
                  const s = Number(entry.servings) || 1;
                  return (
                    <div key={entry.id} className="card-soft rounded-3xl p-3.5 space-y-3">
                      <div className="flex items-center gap-3">
                        <RecipeImage recipe={r} className="w-16 h-16 rounded-2xl shrink-0" />
                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {entry.meal_type}
                          </span>
                          <h3 className="text-sm font-bold text-foreground truncate">{r.title}</h3>
                          <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                            {Math.round(r.calories * s)} kcal · {Math.round(r.protein * s)}g P ·{" "}
                            {Math.round(r.carbs * s)}g C · {Math.round(r.fat * s)}g F
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void removePlanEntry(entry.id)}
                          aria-label={`Remove ${r.title}`}
                          className="w-8 h-8 rounded-xl bg-surface-elevated text-muted-foreground hover:text-destructive flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void updateServings(entry, -0.5)}
                            aria-label="Decrease servings"
                            className="w-7 h-7 rounded-lg bg-surface-elevated flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-bold text-foreground tabular-nums min-w-[54px] text-center">
                            {s} srv
                          </span>
                          <button
                            type="button"
                            onClick={() => void updateServings(entry, 0.5)}
                            aria-label="Increase servings"
                            className="w-7 h-7 rounded-lg bg-surface-elevated flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {entry.logged_meal_id ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--mint-ink)] bg-[var(--mint-soft)] px-3 py-1.5 rounded-xl">
                            <Check className="w-3.5 h-3.5" /> Logged
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === entry.id}
                            onClick={() => void logPlanEntryToDiary(entry)}
                            className="rounded-xl bg-primary text-primary-foreground px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                          >
                            Log to diary
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-5"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md card-float rounded-t-[2rem] sm:rounded-[2rem] max-h-[90vh] overflow-y-auto animate-pop">
            <div className="relative">
              <RecipeImage recipe={selectedRecipe} className="w-full h-52 object-cover" />
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                aria-label="Close recipe"
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-surface/90 text-foreground flex items-center justify-center shadow-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                  <span className="uppercase">{selectedRecipe.meal_type}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {selectedRecipe.prep_time_min} min
                  </span>
                </div>
                <h2 className="text-xl font-bold text-foreground mt-1">{selectedRecipe.title}</h2>
                {selectedRecipe.description && (
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {selectedRecipe.description}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-2xl bg-surface-elevated p-2.5">
                  <p className="text-sm font-bold text-foreground">{Math.round(selectedRecipe.calories * servingQty)}</p>
                  <p className="text-[10px] text-muted-foreground">kcal</p>
                </div>
                <div className="rounded-2xl bg-[var(--lavender-soft)] p-2.5">
                  <p className="text-sm font-bold text-foreground">{Math.round(selectedRecipe.protein * servingQty)}g</p>
                  <p className="text-[10px] text-[var(--lavender-ink)]">Protein</p>
                </div>
                <div className="rounded-2xl bg-[var(--mint-soft)] p-2.5">
                  <p className="text-sm font-bold text-foreground">{Math.round(selectedRecipe.carbs * servingQty)}g</p>
                  <p className="text-[10px] text-[var(--mint-ink)]">Carbs</p>
                </div>
                <div className="rounded-2xl bg-[var(--peach-soft)] p-2.5">
                  <p className="text-sm font-bold text-foreground">{Math.round(selectedRecipe.fat * servingQty)}g</p>
                  <p className="text-[10px] text-[var(--peach-ink)]">Fat</p>
                </div>
              </div>

              <div className="flex items-center justify-between bg-surface-elevated rounded-2xl px-4 py-2.5">
                <span className="text-xs font-semibold text-foreground">
                  Servings ({selectedRecipe.serving_unit})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setServingQty((q) => Math.max(0.5, q - 0.5))}
                    className="w-7 h-7 rounded-lg bg-surface flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-bold tabular-nums">{servingQty}</span>
                  <button
                    type="button"
                    onClick={() => setServingQty((q) => Math.min(10, q + 0.5))}
                    className="w-7 h-7 rounded-lg bg-surface flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                  Ingredients
                </h3>
                <ul className="space-y-1.5 text-sm text-foreground">
                  {selectedRecipe.ingredients.map((ing, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--lavender)] mt-2 shrink-0" />
                      <span>{ing}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                  Instructions
                </h3>
                <ol className="space-y-2 text-sm text-foreground">
                  {selectedRecipe.instructions.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-surface-elevated text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={!!busyId}
                  onClick={() => void addToPlan(selectedRecipe, servingQty, false)}
                  className="rounded-2xl bg-surface-elevated text-foreground py-3.5 text-xs font-bold disabled:opacity-50"
                >
                  Add to Plan
                </button>
                <button
                  type="button"
                  disabled={!!busyId}
                  onClick={() => void addToPlan(selectedRecipe, servingQty, true)}
                  className="rounded-2xl bg-primary text-primary-foreground py-3.5 text-xs font-bold disabled:opacity-50"
                >
                  Plan & Log Now
                </button>
              </div>
              <p className="text-[10px] text-center text-muted-foreground">
                Nutrition values are approximate estimates based on standard ingredients.
              </p>
            </div>
          </div>
        </div>
      )}
    </MobileShell>
  );
}
