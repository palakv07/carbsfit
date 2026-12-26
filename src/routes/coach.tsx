import { createFileRoute } from "@tanstack/react-router";
import { MobileShell } from "@/components/MobileShell";
import { Sparkles, Send } from "lucide-react";
import { dayKey } from "@/lib/store";
import { useAuth } from "@/lib/auth";
import { askCoach } from "@/lib/coach.functions";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/coach")({
  head: () => ({ meta: [{ title: "AI Coach — CarbsFit" }] }),
  component: CoachPage,
});

const suggestions = ["Plan my dinner 🍽️", "Quick workout ⚡", "Why am I tired? 😴", "Swap for samosa 🥟"];

function CoachPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const ask = useServerFn(askCoach);
  const [busy, setBusy] = useState(false);
  const { data: messages = [] } = useQuery({
    queryKey: ["chat", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_messages").select("id,role,content").order("id", { ascending: false }).limit(50);
      if (error) throw error;
      return data.reverse();
    },
  });
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages.length]);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    try {
      await ask({ data: { text: t, day: dayKey() } });
      setInput("");
      await qc.invalidateQueries({ queryKey: ["chat"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not reach your coach.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <MobileShell>
      <header className="px-5 pt-8 flex items-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-gradient-violet glow-violet flex items-center justify-center animate-glow-pulse">
          <Sparkles className="w-6 h-6 text-violet-foreground" />
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Your AI Coach</p>
          <h1 className="text-2xl font-bold">Zara</h1>
          <p className="text-[11px] text-neon flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-neon glow-neon" /> AI assistant · not medical advice
          </p>
        </div>
      </header>

      <main className="px-5 mt-6 space-y-3">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"} animate-pop`}>
            <div
              className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm ${
                m.role === "user"
                  ? "bg-gradient-hero text-neon-foreground rounded-br-md"
                  : "glass rounded-bl-md"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && <p role="status" className="text-xs text-muted-foreground">Zara is typing…</p>}
        <div ref={endRef} />
      </main>

      <div className="px-5 mt-5">
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} className="glass rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 active:scale-95 transition">
              {s}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="glass rounded-full p-1.5 flex items-center gap-2 mt-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Zara anything..."
            aria-label="Message Zara"
            maxLength={500}
            className="flex-1 bg-transparent px-4 py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          <button type="submit" disabled={busy} className="w-10 h-10 rounded-full bg-gradient-hero glow-neon flex items-center justify-center active:scale-95 transition" aria-label="Send">
            <Send className="w-4 h-4 text-neon-foreground" />
          </button>
        </form>
      </div>
    </MobileShell>
  );
}
