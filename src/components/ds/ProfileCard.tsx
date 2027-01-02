import { Flame, Trophy, Award } from "lucide-react";

export function ProfileCard({
  name,
  email,
  levelLabel,
  streak,
  xp,
  badgesEarned,
  avatarUrl,
}: {
  name: string;
  email?: string | null;
  levelLabel: string;
  streak: number;
  xp: number;
  badgesEarned: number;
  avatarUrl?: string | null;
}) {
  const initial = (name.trim()[0] ?? "U").toUpperCase();
  return (
    <section className="card-soft rounded-3xl p-5">
      <div className="flex items-center gap-4">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            className="w-16 h-16 rounded-2xl object-cover bg-[var(--lavender-soft)] shrink-0"
          />
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-[var(--lavender-soft)] text-[var(--lavender-ink)] flex items-center justify-center text-2xl font-bold shrink-0">
            {initial}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-foreground truncate">{name || "Your profile"}</h2>
          <p className="text-xs font-semibold text-[var(--lavender-ink)] mt-0.5">{levelLabel}</p>
          {email && <p className="text-xs text-muted-foreground truncate mt-0.5">{email}</p>}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-border">
        <div className="rounded-2xl bg-[var(--peach-soft)] p-2.5 text-center">
          <Flame className="w-4 h-4 text-[var(--peach-ink)] mx-auto" />
          <p className="text-base font-bold text-foreground mt-0.5 tabular-nums">{streak}</p>
          <p className="text-[10px] font-medium text-[var(--peach-ink)]">Streak</p>
        </div>
        <div className="rounded-2xl bg-[var(--mint-soft)] p-2.5 text-center">
          <Trophy className="w-4 h-4 text-[var(--mint-ink)] mx-auto" />
          <p className="text-base font-bold text-foreground mt-0.5 tabular-nums">
            {xp >= 1000 ? `${(xp / 1000).toFixed(1)}k` : xp}
          </p>
          <p className="text-[10px] font-medium text-[var(--mint-ink)]">XP</p>
        </div>
        <div className="rounded-2xl bg-[var(--lavender-soft)] p-2.5 text-center">
          <Award className="w-4 h-4 text-[var(--lavender-ink)] mx-auto" />
          <p className="text-base font-bold text-foreground mt-0.5 tabular-nums">{badgesEarned}</p>
          <p className="text-[10px] font-medium text-[var(--lavender-ink)]">Badges</p>
        </div>
      </div>
    </section>
  );
}
