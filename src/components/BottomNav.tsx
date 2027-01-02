import { Link, useLocation } from "@tanstack/react-router";
import { Home, UtensilsCrossed, ScanLine, Dumbbell, User } from "lucide-react";

type Tab = { to: string; label: string; icon: typeof Home; hero?: boolean };

const tabs: Tab[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/meals", label: "Meals", icon: UtensilsCrossed },
  { to: "/scan", label: "Scan", icon: ScanLine, hero: true },
  { to: "/workout", label: "Workout", icon: Dumbbell },
  { to: "/profile", label: "Profile", icon: User },
];

export function BottomNavigation() {
  const { pathname } = useLocation();
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[460px] z-50 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none"
      aria-label="Primary navigation"
    >
      <div className="pointer-events-auto card-float rounded-[1.75rem] flex items-center justify-around px-2 py-2 relative">
        {tabs.map(({ to, label, icon: Icon, hero }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          if (hero) {
            return (
              <Link
                key={to}
                to={to}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className="-mt-6 active:scale-95 transition"
              >
                <div
                  className={`w-14 h-14 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg ${
                    active ? "ring-4 ring-[var(--lavender)]" : ""
                  }`}
                >
                  <Icon className="w-6 h-6" strokeWidth={2.2} />
                </div>
              </Link>
            );
          }
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-2xl transition-colors min-w-[56px] ${
                active
                  ? "text-foreground bg-[var(--lavender-soft)]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
              <span className="text-[10px] font-semibold">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export const BottomNav = BottomNavigation;
