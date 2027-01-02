import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dayKey, syncXpSafe, type MealType } from "@/lib/store";
import { estimateNutritionScore } from "@/lib/targets";
import type { MealItem } from "@/components/ds/MealCard";
import { toast } from "sonner";

export function MealEditorDialog({
  open,
  initialMeal,
  defaultMealType = "snack",
  day = dayKey(),
  onClose,
  onSaved,
}: {
  open: boolean;
  initialMeal?: MealItem | null;
  defaultMealType?: MealType;
  day?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [portion, setPortion] = useState("1 serving");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialMeal) {
      setName(initialMeal.name);
      setMealType((initialMeal.meal_type as MealType) || "snack");
      setPortion(initialMeal.portion ?? "1 serving");
      setCalories(String(initialMeal.calories));
      setProtein(String(initialMeal.protein));
      setCarbs(String(initialMeal.carbs));
      setFat(String(initialMeal.fat));
      setFiber(String(initialMeal.fiber));
    } else {
      setName("");
      setMealType(defaultMealType);
      setPortion("1 serving");
      setCalories("");
      setProtein("");
      setCarbs("");
      setFat("");
      setFiber("0");
    }
  }, [open, initialMeal, defaultMealType]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanName = name.trim().slice(0, 120);
    if (!cleanName) {
      toast.error("Please enter a meal name.");
      return;
    }

    const kcal = Math.max(0, Math.min(5000, Math.round(Number(calories) || 0)));
    const p = Math.max(0, Math.min(500, Math.round(Number(protein) || 0)));
    const c = Math.max(0, Math.min(1000, Math.round(Number(carbs) || 0)));
    const f = Math.max(0, Math.min(500, Math.round(Number(fat) || 0)));
    const fib = Math.max(0, Math.min(200, Math.round(Number(fiber) || 0)));
    const score = estimateNutritionScore({ calories: kcal, protein: p, carbs: c, fat: f, fiber: fib });

    setSaving(true);
    try {
      if (initialMeal) {
        const { error } = await supabase
          .from("meals")
          .update({
            name: cleanName,
            meal_type: mealType,
            portion: portion.trim().slice(0, 200) || null,
            calories: kcal,
            protein: p,
            carbs: c,
            fat: f,
            fiber: fib,
            score,
          })
          .eq("id", initialMeal.id);
        if (error) throw error;
        toast.success("Meal updated");
      } else {
        const { error } = await supabase.from("meals").insert({
          day,
          name: cleanName,
          meal_type: mealType,
          portion: portion.trim().slice(0, 200) || null,
          calories: kcal,
          protein: p,
          carbs: c,
          fat: f,
          fiber: fib,
          score,
          is_ai_estimate: false,
        });
        if (error) throw error;
        await syncXpSafe(day);
        toast.success("Meal logged");
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save meal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meal-editor-title"
    >
      <div className="w-full max-w-md card-float rounded-t-[2rem] sm:rounded-[2rem] p-6 max-h-[90vh] overflow-y-auto animate-pop">
        <div className="flex items-center justify-between mb-4">
          <h2 id="meal-editor-title" className="text-lg font-bold text-foreground">
            {initialMeal ? "Edit meal" : "Log meal manually"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-surface-elevated flex items-center justify-center text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="text-xs font-semibold text-muted-foreground">Meal name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Dal & 2 Rotis"
              maxLength={120}
              required
              className="mt-1 w-full rounded-2xl bg-surface-elevated px-4 py-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--lavender)]"
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMealType(t)}
                className={`py-2 rounded-xl text-xs font-semibold capitalize transition ${
                  mealType === t
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-elevated text-muted-foreground"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumInput label="Calories (kcal)" value={calories} onChange={setCalories} required />
            <div>
              <label className="text-xs font-semibold text-muted-foreground">Portion</label>
              <input
                value={portion}
                onChange={(e) => setPortion(e.target.value)}
                placeholder="1 bowl"
                maxLength={200}
                className="mt-1 w-full rounded-2xl bg-surface-elevated px-3.5 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--lavender)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <NumInput label="Protein g" value={protein} onChange={setProtein} />
            <NumInput label="Carbs g" value={carbs} onChange={setCarbs} />
            <NumInput label="Fat g" value={fat} onChange={setFat} />
            <NumInput label="Fiber g" value={fiber} onChange={setFiber} />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full mt-2 rounded-2xl bg-primary text-primary-foreground py-3.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {initialMeal ? "Save changes" : "Add to diary"}
          </button>
        </form>
      </div>
    </div>
  );
}

function NumInput({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-[11px] font-semibold text-muted-foreground block truncate">{label}</label>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={5000}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-2xl bg-surface-elevated px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-[var(--lavender)]"
      />
    </div>
  );
}
