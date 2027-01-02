import { BottomNav } from "./BottomNav";

export function MobileShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen min-h-[100dvh] w-full bg-background flex justify-center">
      <div className="w-full max-w-[460px] md:max-w-3xl lg:max-w-5xl min-h-screen relative pb-[calc(6.75rem+env(safe-area-inset-bottom))]">
        {children}
        <BottomNav />
      </div>
    </div>
  );
}
