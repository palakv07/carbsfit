import { Link, useLocation } from "@tanstack/react-router";
import { Home, Swords, ScanLine, Sparkles, User } from "lucide-react";

type Tab = { to: string; label: string; icon: typeof Home; hero?: boolean };
const tabs: Tab[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/quests", label: "Quests", icon: Swords },
  { to: "/scan", label: "Scan", icon: ScanLine, hero: true },
  { to: "/coach", label: "Coach", icon: Sparkles },
  { to: "/profile", label: "You", icon: User },
];

export function BottomNav() {
  const { pathname } = useLocation();
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] z-50 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 bg-gradient-to-t from-background via-background/90 to-transparent" aria-label="Main">
      <div className="glass rounded-3xl flex items-center justify-around px-2 py-2 relative">
        {tabs.map(({ to, label, icon: Icon, hero }) => {
          const active = pathname === to;
          if (hero) {
            return (
              <Link key={to} to={to} className="-mt-6 relative" aria-label={label} aria-current={active ? "page" : undefined}>
                <div className={`w-14 h-14 rounded-full bg-gradient-hero flex items-center justify-center ${active ? "ring-4 ring-neon/40" : ""}`}>
                  <Icon className="w-7 h-7 text-neon-foreground" strokeWidth={2.5} />
                </div>
              </Link>
            );
          }
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 px-3 py-2 rounded-2xl transition-colors ${
                active ? "text-neon bg-neon/15" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={2.2} />
              <span className="text-[10px] font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
