import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, Send, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MobileShell } from "@/components/MobileShell";
import { AppHeader } from "@/components/ds/AppHeader";
import { ConfirmationDialog, EmptyState } from "@/components/ds/States";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { apiClient } from "@/lib/api-client";
import { dayKey } from "@/lib/store";

export const Route = createFileRoute("/coach")({
  head: () => ({ meta: [{ title: "AI Coach Zara — CarbsFit" }] }),
  component: CoachPage,
});

const SUGGESTIONS = [
  "Plan a balanced dinner",
  "Quick 20 min workout",
  "High-protein breakfast ideas",
  "Healthy swap for samosa",
];

type ChatRow = {
  id: number;
  role: string;
  content: string;
  created_at?: string;
};

function CoachPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const inFlightRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  const chatQuery = useQuery({
    queryKey: ["chat", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("id, role, content, created_at")
        .order("id", { ascending: false })
        .limit(60);
      if (error) throw error;
      return ((data ?? []) as ChatRow[]).reverse();
    },
  });

  const messages = chatQuery.data ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, busy]);

  const send = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || inFlightRef.current) return;
    inFlightRef.current = true;
    setBusy(true);
    setErrorMsg(null);
    setFailedPrompt(null);

    try {
      await apiClient.askCoach({ text, day: dayKey() });
      setInput("");
      await qc.invalidateQueries({ queryKey: ["chat"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not reach Zara right now.";
      setErrorMsg(msg);
      setFailedPrompt(text);
    } finally {
      setBusy(false);
      inFlightRef.current = false;
    }
  };

  const clearHistory = async () => {
    if (!user || clearing) return;
    setClearing(true);
    const { error } = await supabase.from("chat_messages").delete().eq("user_id", user.id);
    setClearing(false);
    setConfirmClear(false);
    if (error) {
      toast.error("Could not delete conversation. Apply the latest Supabase migration to enable chat deletion.");
      return;
    }
    toast.success("Conversation cleared");
    await qc.invalidateQueries({ queryKey: ["chat"] });
  };

  return (
    <MobileShell>
      <AppHeader
        eyebrow="AI Nutrition Coach"
        title="Zara"
        subtitle="Guidance only · not medical advice"
        right={
          messages.length > 0 ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              aria-label="Clear conversation"
              className="w-10 h-10 rounded-full card-soft flex items-center justify-center text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : null
        }
      />

      <main className="px-5 mt-3 space-y-3 pb-36">
        {messages.length === 0 && !busy && (
          <EmptyState
            icon={<Sparkles className="w-5 h-5 text-[var(--lavender-ink)]" />}
            title="Ask Zara anything"
            description="Get practical meal ideas, healthier swaps, and workout suggestions tailored to your logged data. For medical concerns, always consult a doctor."
          />
        )}

        {messages.map((m) => {
          const isUser = m.role === "user";
          const time = m.created_at
            ? new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            : null;
          return (
            <div key={m.id} className={`flex flex-col ${isUser ? "items-end" : "items-start"} animate-pop`}>
              <div
                className={`max-w-[82%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? "bg-primary text-primary-foreground rounded-br-sm"
                    : "card-soft text-foreground rounded-bl-sm"
                }`}
              >
                {m.content}
              </div>
              {time && (
                <span className="text-[10px] text-muted-foreground mt-1 px-1">{time}</span>
              )}
            </div>
          );
        })}

        {busy && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--lavender-ink)]" />
            Zara is thinking…
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="card-soft rounded-2xl p-3.5 bg-[var(--peach-soft)]/60 border border-[var(--peach)] flex items-start justify-between gap-3"
          >
            <p className="text-xs text-foreground leading-relaxed">{errorMsg}</p>
            {failedPrompt && (
              <button
                type="button"
                onClick={() => void send(failedPrompt)}
                className="shrink-0 rounded-xl bg-primary text-primary-foreground px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            )}
          </div>
        )}

        <div ref={endRef} />
      </main>

      {/* Composer anchored gently above bottom nav */}
      <div className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-[460px] px-4 z-40">
        {messages.length < 2 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy}
                onClick={() => void send(s)}
                className="card-soft rounded-full px-3.5 py-2 text-xs font-medium text-foreground whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
          className="card-float rounded-full p-1.5 flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message Zara…"
            aria-label="Message Zara"
            maxLength={500}
            className="flex-1 bg-transparent px-4 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground min-w-0"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 disabled:opacity-40 active:scale-95 transition"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>

      <ConfirmationDialog
        open={confirmClear}
        title="Delete chat history?"
        description="This permanently removes your conversation with Zara."
        confirmLabel="Delete"
        destructive
        busy={clearing}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => void clearHistory()}
      />
    </MobileShell>
  );
}
