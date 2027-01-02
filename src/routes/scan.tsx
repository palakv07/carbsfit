import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check, Plus, Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { FoodScanner } from "@/components/ds/FoodScanner";
import { MealCard, type MealItem } from "@/components/ds/MealCard";
import { EmptyState } from "@/components/ds/States";
import { MealEditorDialog } from "@/components/MealEditorDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { apiClient, type ScanMealResponse } from "@/lib/api-client";
import { dayKey, syncXpSafe, type MealType } from "@/lib/store";
import { estimateNutritionScore } from "@/lib/targets";

export const Route = createFileRoute("/scan")({
  validateSearch: (search: Record<string, unknown>) => ({
    mealType:
      search.mealType === "breakfast" ||
      search.mealType === "lunch" ||
      search.mealType === "dinner" ||
      search.mealType === "snack"
        ? (search.mealType as MealType)
        : undefined,
  }),
  head: () => ({ meta: [{ title: "Scan Meal — CarbsFit" }] }),
  component: ScanPage,
});

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_RAW_BYTES = 15 * 1024 * 1024;

const fileToDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error("Could not read image file."));
    r.readAsDataURL(file);
  });

const compressImage = (dataUrl: string, maxDim = 1024, quality = 0.8) =>
  new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const out = canvas.toDataURL("image/jpeg", quality);
      if (out.length > 3_900_000) {
        resolve(canvas.toDataURL("image/jpeg", 0.6));
      } else {
        resolve(out);
      }
    };
    img.onerror = () => reject(new Error("Unsupported or corrupted image."));
    img.src = dataUrl;
  });

type EditableDraft = {
  name: string;
  portion: string;
  mealType: MealType;
  calories: number;
  carbs: number;
  protein: number;
  fat: number;
  fiber: number;
  score: "A" | "B" | "C";
  scoreReason: string;
  swaps: { swap: string; benefit: string }[];
};

function ScanPage() {
  const { user } = useAuth();
  const { mealType: searchMealType } = Route.useSearch();
  const qc = useQueryClient();
  const today = dayKey();

  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditableDraft | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const inFlightRef = useRef(false);

  const scansQuery = useQuery({
    queryKey: ["recent_scans", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const result = await supabase
        .from("meals")
        .select("id, day, name, calories, carbs, protein, fat, fiber, portion, score, meal_type, is_ai_estimate, created_at")
        .order("created_at", { ascending: false })
        .limit(12);
      if (result.error && /column .* does not exist/i.test(result.error.message)) {
        const legacy = await supabase
          .from("meals")
          .select("id, day, name, calories, carbs, protein, fat, fiber, portion, score, created_at")
          .order("created_at", { ascending: false })
          .limit(12);
        if (legacy.error) throw legacy.error;
        return (legacy.data ?? []) as MealItem[];
      }
      if (result.error) throw result.error;
      return (result.data ?? []) as MealItem[];
    },
  });

  const analyzeDataUrl = async (rawDataUrl: string) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setScanError(null);
    setDraft(null);
    setScanning(true);
    try {
      const compressed = await compressImage(rawDataUrl);
      setPreview(compressed);
      const res: ScanMealResponse = await apiClient.scanMeal({
        imageDataUrl: compressed,
        day: today,
        mealType: searchMealType ?? "snack",
        autoSave: false,
      });

      if (res.name.trim().toLowerCase() === "not food") {
        setScanError("No food was detected in that photo. Try a clearer angle or log manually.");
        return;
      }

      setDraft({
        name: res.name,
        portion: res.portion,
        mealType: searchMealType ?? guessMealType(),
        calories: res.calories,
        carbs: res.carbs,
        protein: res.protein,
        fat: res.fat,
        fiber: res.fiber,
        score: res.score,
        scoreReason: res.scoreReason,
        swaps: res.swaps,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not analyze this meal.";
      setScanError(msg);
      toast.error(msg);
    } finally {
      setScanning(false);
      inFlightRef.current = false;
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      toast.error("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_RAW_BYTES) {
      toast.error("Image is too large (max 15 MB).");
      return;
    }
    try {
      const raw = await fileToDataUrl(file);
      await analyzeDataUrl(raw);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load image.");
    }
  };

  const triggerPick = (source: "camera" | "gallery") => {
    if (scanning) return;
    if (source === "camera") cameraRef.current?.click();
    else galleryRef.current?.click();
  };

  const saveDraft = async () => {
    if (!draft || saving) return;
    const cleanName = draft.name.trim().slice(0, 120);
    if (!cleanName) return toast.error("Please enter a dish name.");
    setSaving(true);
    try {
      const score = estimateNutritionScore(draft);
      const { error } = await supabase.from("meals").insert({
        day: today,
        name: cleanName,
        portion: draft.portion.trim().slice(0, 200) || null,
        meal_type: draft.mealType,
        calories: Math.max(0, Math.min(5000, Math.round(draft.calories))),
        carbs: Math.max(0, Math.min(1000, Math.round(draft.carbs))),
        protein: Math.max(0, Math.min(500, Math.round(draft.protein))),
        fat: Math.max(0, Math.min(500, Math.round(draft.fat))),
        fiber: Math.max(0, Math.min(200, Math.round(draft.fiber))),
        score,
        is_ai_estimate: true,
      });
      if (error) throw error;
      await syncXpSafe(today);
      toast.success(`${cleanName} logged to today's diary`);
      setDraft(null);
      setPreview(null);
      await qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save meal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileShell>
      <AppHeader
        eyebrow="AI Food Scanner"
        title="Scan Meal"
        subtitle="Snap your plate, verify the estimate, then save"
        right={
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="card-soft rounded-full px-3.5 py-2 text-xs font-semibold text-foreground inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Manual
          </button>
        }
      />

      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      <main className="px-5 mt-3 space-y-5">
        <FoodScanner
          preview={preview}
          scanning={scanning}
          onCapture={() => void triggerPick("camera")}
          onGallery={() => void triggerPick("gallery")}
          onClear={() => {
            setPreview(null);
            setDraft(null);
            setScanError(null);
          }}
        />

        {scanError && (
          <div
            role="alert"
            className="card-soft rounded-3xl p-4 border border-[var(--peach)] bg-[var(--peach-soft)]/50 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--peach-ink)] shrink-0 mt-0.5" />
              <p className="text-xs text-foreground leading-relaxed">{scanError}</p>
            </div>
            <button
              type="button"
              onClick={() => setManualOpen(true)}
              className="w-full rounded-2xl bg-primary text-primary-foreground py-2.5 text-xs font-semibold"
            >
              Log this meal manually instead
            </button>
          </div>
        )}

        {/* Editable review card BEFORE saving */}
        {draft && (
          <section className="card-soft rounded-[2rem] p-5 space-y-4 animate-pop">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--lavender-soft)] text-[var(--lavender-ink)]">
                  <Sparkles className="w-3 h-3" /> AI Estimate — verify before saving
                </span>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Adjust name, portion, or macros if needed. Values are visual estimates, not lab measurements.
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-[var(--mint-soft)] text-[var(--mint-ink)] flex items-center justify-center font-bold text-lg shrink-0">
                {estimateNutritionScore(draft)}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-muted-foreground">Dish name</label>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full rounded-2xl bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-[var(--lavender)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground">Portion</label>
                  <input
                    value={draft.portion}
                    onChange={(e) => setDraft({ ...draft, portion: e.target.value })}
                    className="mt-1 w-full rounded-2xl bg-surface-elevated px-3.5 py-2 text-xs text-foreground outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-muted-foreground">Meal slot</label>
                  <select
                    value={draft.mealType}
                    onChange={(e) => setDraft({ ...draft, mealType: e.target.value as MealType })}
                    className="mt-1 w-full rounded-2xl bg-surface-elevated px-3 py-2 text-xs font-semibold text-foreground outline-none"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snack">Snack</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    ["calories", "kcal"],
                    ["protein", "Pro g"],
                    ["carbs", "Carb g"],
                    ["fat", "Fat g"],
                    ["fiber", "Fib g"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} className="rounded-2xl bg-surface-elevated p-2 text-center">
                    <label className="text-[10px] font-semibold text-muted-foreground block">
                      {label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={key === "calories" ? 5000 : 1000}
                      value={draft[key]}
                      onChange={(e) =>
                        setDraft({ ...draft, [key]: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full text-center text-sm font-bold text-foreground bg-transparent outline-none mt-0.5 tabular-nums"
                    />
                  </div>
                ))}
              </div>
            </div>

            {draft.scoreReason && (
              <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                <Check className="w-3.5 h-3.5 text-[var(--mint-ink)] shrink-0 mt-0.5" />
                <span>{draft.scoreReason}</span>
              </p>
            )}

            {draft.swaps.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-foreground">Healthier alternatives</p>
                {draft.swaps.map((s, i) => (
                  <div key={i} className="rounded-2xl bg-surface-elevated p-3">
                    <p className="text-xs font-semibold text-foreground">{s.swap}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{s.benefit}</p>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => void saveDraft()}
              disabled={saving}
              className="w-full rounded-2xl bg-primary text-primary-foreground py-3.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save to {draft.mealType} diary
            </button>
          </section>
        )}

        <section className="space-y-2.5">
          <h2 className="text-sm font-bold text-foreground px-1">Recent Logged Meals</h2>
          {(scansQuery.data ?? []).length === 0 ? (
            <EmptyState
              icon={<Sparkles className="w-5 h-5" />}
              title="No meals logged yet"
              description="Scan a plate or tap Manual to log your first meal."
            />
          ) : (
            <div className="space-y-2">
              {(scansQuery.data ?? []).map((m) => (
                <MealCard key={m.id} meal={m} />
              ))}
            </div>
          )}
        </section>
      </main>

      <MealEditorDialog
        open={manualOpen}
        defaultMealType={searchMealType ?? guessMealType()}
        day={today}
        onClose={() => setManualOpen(false)}
        onSaved={() => void qc.invalidateQueries()}
      />
    </MobileShell>
  );
}

function guessMealType(): MealType {
  const h = new Date().getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 21) return "dinner";
  return "snack";
}
