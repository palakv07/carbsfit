import { BottomNav } from "./BottomNav";

export function MobileShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full flex justify-center">
      <div className="w-full max-w-[440px] md:max-w-3xl lg:max-w-5xl min-h-screen relative pb-[calc(8rem+env(safe-area-inset-bottom))]">
        {children}
        <BottomNav />
      </div>
    </div>
  );
}
