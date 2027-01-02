import { Camera, Image as ImageIcon, Loader2, ScanLine, X } from "lucide-react";

export function FoodScanner({
  preview,
  scanning,
  onCapture,
  onGallery,
  onClear,
}: {
  preview: string | null;
  scanning: boolean;
  onCapture: () => void;
  onGallery: () => void;
  onClear: () => void;
}) {
  return (
    <div>
      <div className="relative rounded-[2rem] card-soft aspect-[4/3] overflow-hidden flex items-center justify-center bg-surface-elevated">
        {preview ? (
          <img src={preview} alt="Meal preview" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <div className="text-center px-6">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[var(--lavender-soft)] flex items-center justify-center mb-3">
              <ScanLine className="w-8 h-8 text-[var(--lavender-ink)]" />
            </div>
            <p className="text-sm font-bold text-foreground">Snap or upload your plate</p>
            <p className="text-xs text-muted-foreground mt-1">
              Roti, dal, dosa, bowls, salads, snacks & more
            </p>
          </div>
        )}

        <div className="absolute inset-5 rounded-2xl border-2 border-dashed border-white/60 pointer-events-none" />

        {scanning && (
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex flex-col items-center justify-center text-white px-6 text-center">
            <Loader2 className="w-9 h-9 animate-spin mb-3" />
            <p className="text-sm font-bold">Estimating nutrition…</p>
            <p className="text-xs opacity-85 mt-1">
              Analyzing portion, macros & healthier swaps
            </p>
          </div>
        )}

        {preview && !scanning && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear photo"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface/90 text-foreground flex items-center justify-center shadow-sm"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <button
          type="button"
          onClick={onGallery}
          disabled={scanning}
          className="card-soft rounded-2xl py-3.5 text-sm font-semibold text-foreground flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-50"
        >
          <ImageIcon className="w-4 h-4" /> Gallery
        </button>
        <button
          type="button"
          onClick={onCapture}
          disabled={scanning}
          className="bg-primary text-primary-foreground rounded-2xl py-3.5 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
        >
          <Camera className="w-4 h-4" /> {scanning ? "Scanning…" : "Camera"}
        </button>
      </div>
    </div>
  );
}
