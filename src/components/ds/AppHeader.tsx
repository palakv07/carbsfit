import { Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function AppHeader({
  title,
  subtitle,
  eyebrow,
  backTo,
  right,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  backTo?: string;
  right?: React.ReactNode;
}) {
  return (
    <header className="px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {backTo && (
          <Link
            to={backTo}
            aria-label="Go back"
            className="w-10 h-10 rounded-full card-soft flex items-center justify-center text-foreground shrink-0 active:scale-95 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {eyebrow}
            </p>
          )}
          <h1 className="text-2xl font-bold text-foreground truncate leading-tight">{title}</h1>
          {subtitle && (
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </header>
  );
}
