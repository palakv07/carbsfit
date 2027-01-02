import { Search, X } from "lucide-react";

export function FoodSearch({
  value,
  onChange,
  placeholder = "Search recipes, dishes, or tags…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="card-soft rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 focus-within:ring-2 focus-within:ring-[var(--lavender)]">
      <Search className="w-4 h-4 text-muted-foreground shrink-0" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground min-w-0"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="w-6 h-6 rounded-full bg-surface-elevated flex items-center justify-center text-muted-foreground"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
