import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { chatWithArt } from "@/lib/art-chat.functions";
import { HABITS } from "@/lib/habits";
import { todayISO, isoDate, addDays } from "@/lib/date-utils";

type Row = {
  id: string;
  session_id: string | null;
  role: "user" | "assistant" | "system";
  content: string;
  saved_to_banco: boolean;
  created_at: string;
};

type Session = {
  id: string;
  active: boolean;
  archived_at: string | null;
  started_at: string;
};

function partOfDay(): string {
  const h = new Date().getHours();
  if (h < 12) return "manhã";
  if (h < 18) return "tarde";
  return "noite";
}

const QUICK_PROMPTS = [
  { icon: "📋", label: "Planeje meu dia", text: "Me ajuda a planejar o dia agora. Olha meu contexto e me diga por onde começar." },
  { icon: "🎯", label: "Como está minha semana?", text: "Como você avalia minha semana até aqui? Sem suavizar." },
  { icon: "💡", label: "Tenho um insight", text: "Tive um insight agora: " },
  { icon: "⚡", label: "Me confronta", text: "Preciso que você me confronte. O que eu estou evitando ver?" },
  { icon: "🙏", label: "Preciso de direção", text: "Preciso de direção. Fala comigo." },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

export function ArtChat() {
  const call = useServerFn(chatWithArt);
  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [feedOpen, setFeedOpen] = useState(false);
  const [feedText, setFeedText] = useState("");
  const [bookmark, setBookmark] = useState<{ id: string; title: string; category: "fe" | "cocriacao" } | null>(null);
  const [taskPrompt, setTaskPrompt] = useState<{ title: string; date: string } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, sending]);

  async function init() {
    setLoading(true);
    let { data: s } = await sb
      .from("art_conversation_sessions")
      .select("*")
      .eq("active", true)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!s) {
      const { data: created } = await sb
        .from("art_conversation_sessions")
        .insert({ active: true })
        .select()
        .single();
      s = created;
    }
    setSession(s as Session);

    const { data: msgs } = await sb
      .from("art_conversations")
      .select("*")
      .eq("session_id", s!.id)
      .order("created_at", { ascending: true });

    const list = (msgs as Row[]) ?? [];
    setMessages(list);
    setLoading(false);

    if (list.length === 0) void openConversation(s!.id);
  }

  async function buildContext() {
    const date = todayISO();
    const from90 = isoDate(addDays(new Date(), -90));
    const [habitsRes, logRes, plansRes, coffeeRes, tasksRes] = await Promise.all([
      supabase.from("habit_logs").select("habit_key, done").eq("date", date),
      supabase.from("daily_logs").select("morning_writing, ritual_done").eq("date", date).maybeSingle(),
      supabase.from("plan_items").select("plan_key, done"),
      supabase
        .from("habit_logs")
        .select("date, done")
        .eq("habit_key", "sem_cafe")
        .gte("date", from90)
        .order("date", { ascending: false }),
      supabase.from("daily_tasks").select("text, done").eq("date", date),
    ]);

    const habitsMap = new Map<string, boolean>();
    (habitsRes.data ?? []).forEach((h) => habitsMap.set(h.habit_key, h.done));
    const habitsDone = HABITS.filter((h) => habitsMap.get(h.key)).map((h) => h.label);
    const habitsPending = HABITS.filter((h) => !habitsMap.get(h.key)).map((h) => h.label);

    let streak = 0;
    const coffeeSet = new Map<string, boolean>();
    (coffeeRes.data ?? []).forEach((r) => coffeeSet.set(r.date, r.done));
    let cur = new Date();
    for (let i = 0; i < 90; i++) {
      if (coffeeSet.get(isoDate(cur))) streak++;
      else break;
      cur = addDays(cur, -1);
    }

    const plans: Record<string, { done: number; total: number }> = {
      mr: { done: 0, total: 0 },
      tech: { done: 0, total: 0 },
    };
    (plansRes.data ?? []).forEach((p) => {
      if (!plans[p.plan_key]) plans[p.plan_key] = { done: 0, total: 0 };
      plans[p.plan_key].total++;
      if (p.done) plans[p.plan_key].done++;
    });

    const todayTasks = (tasksRes.data ?? []).map((t) => `${t.done ? "✓" : "○"} ${t.text}`);

    return {
      dateISO: date,
      partOfDay: partOfDay(),
      habitsDone,
      habitsPending,
      ritualDone: logRes.data?.ritual_done ?? false,
      daysWithoutCoffee: streak,
      morningWriting: logRes.data?.morning_writing ?? "",
      mrProgress: `${plans.mr.done}/${plans.mr.total}`,
      techProgress: `${plans.tech.done}/${plans.tech.total}`,
      funilIdalina: "—",
      todayTasks,
    };
  }

  function historyForApi(list: Row[]) {
    return list
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
  }

  async function openConversation(sessionId: string) {
    setSending(true);
    setError(null);
    try {
      const context = await buildContext();
      const result = await call({ data: { history: [], context, opening: true } });
      const { data } = await sb
        .from("art_conversations")
        .insert({ session_id: sessionId, role: "assistant", content: result.message })
        .select()
        .single();
      if (data) setMessages((m) => [...m, data as Row]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function send(text: string, extraSystem?: string) {
    if (!session || !text.trim()) return;
    setSending(true);
    setError(null);
    const trimmed = text.trim();
    setInput("");
    try {
      const { data: uMsg } = await sb
        .from("art_conversations")
        .insert({ session_id: session.id, role: "user", content: trimmed })
        .select()
        .single();
      const nextList = uMsg ? [...messages, uMsg as Row] : messages;
      setMessages(nextList);

      const context = await buildContext();
      const result = await call({
        data: {
          history: historyForApi(nextList),
          userMessage: trimmed,
          context,
          extraSystem,
        },
      });
      const { data: aMsg } = await sb
        .from("art_conversations")
        .insert({ session_id: session.id, role: "assistant", content: result.message })
        .select()
        .single();
      if (aMsg) setMessages((m) => [...m, aMsg as Row]);
      if (result.suggestedTask) setTaskPrompt(result.suggestedTask);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function archiveAndStartNew() {
    if (!session) return;
    if (!confirm("Iniciar nova conversa? O histórico será arquivado.")) return;
    await sb
      .from("art_conversation_sessions")
      .update({ active: false, archived_at: new Date().toISOString() })
      .eq("id", session.id);
    setMessages([]);
    setSession(null);
    void init();
  }

  async function feedContext() {
    const txt = feedText.trim();
    if (!txt) return;
    setFeedOpen(false);
    setFeedText("");
    const extra = `[CONTEXTO ADICIONADO PELO USUÁRIO]:\n${txt}\n\nProcesse esse conteúdo, integre ao que você já sabe sobre mim e confirme como isso impacta meu caminho.`;
    await send("(alimentei o ART com contexto novo — leia acima e responda)", extra);
  }

  async function confirmSaveBookmark() {
    if (!bookmark) return;
    const { id, title, category } = bookmark;
    const msg = messages.find((m) => m.id === id);
    if (!msg) return;
    await supabase
      .from("knowledge_entries")
      .insert({ category, title: title.trim() || "Trecho do ART", description: msg.content, source: "ART" });
    await sb.from("art_conversations").update({ saved_to_banco: true }).eq("id", id);
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, saved_to_banco: true } : m)));
    setBookmark(null);
  }

  async function confirmAddTask() {
    if (!taskPrompt) return;
    await sb.from("daily_tasks").insert({
      date: taskPrompt.date,
      text: taskPrompt.title,
      done: false,
      suggested_by_art: true,
      status: "aberta",
    });
    setTaskPrompt(null);
  }

  const canSend = useMemo(() => !sending && input.trim().length > 0, [sending, input]);

  return (
    <div
      className="rounded-2xl border overflow-hidden flex flex-col"
      style={{
        background: "linear-gradient(160deg, #0e1628 0%, #141d35 100%)",
        borderColor: "rgba(80,120,200,0.2)",
        height: "calc(100vh - 260px)",
        minHeight: 460,
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-4 py-3 border-b"
        style={{ borderColor: "rgba(80,120,200,0.15)" }}
      >
        <div
          className="h-8 w-8 rounded-full flex items-center justify-center text-sm text-white"
          style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
        >
          ✦
        </div>
        <div className="flex-1 text-sm font-medium text-white/90">Conversa com ART</div>
        <button
          onClick={() => setFeedOpen(true)}
          className="text-[11px] rounded-full border px-2.5 py-1 text-white/80 hover:text-white"
          style={{ borderColor: "rgba(140,180,240,0.3)", background: "rgba(50,102,173,0.15)" }}
        >
          + Alimentar
        </button>
        <button
          onClick={archiveAndStartNew}
          title="Iniciar nova conversa"
          className="text-white/60 hover:text-white text-base px-2"
        >
          🗑
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
        {loading ? (
          <div className="text-center text-xs text-muted-foreground py-6">carregando…</div>
        ) : (
          messages.map((m) => <Bubble key={m.id} msg={m} onBookmark={(cat) => setBookmark({ id: m.id, title: m.content.slice(0, 60), category: cat })} />)
        )}
        {sending && <TypingBubble />}
        {error && (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">
            {error}
          </div>
        )}
      </div>

      {/* Quick prompts */}
      <div className="flex gap-2 overflow-x-auto px-3 py-2 border-t" style={{ borderColor: "rgba(80,120,200,0.15)" }}>
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            onClick={() => setInput(q.text)}
            className="shrink-0 text-[11px] rounded-full border px-3 py-1.5 text-white/85 hover:text-white whitespace-nowrap"
            style={{ borderColor: "rgba(140,180,240,0.3)", background: "rgba(50,102,173,0.1)" }}
          >
            <span className="mr-1">{q.icon}</span>
            {q.label}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) void send(input);
        }}
        className="flex items-end gap-2 p-3 border-t"
        style={{ borderColor: "rgba(80,120,200,0.15)" }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (canSend) void send(input);
            }
          }}
          placeholder="Fala com o ART..."
          rows={1}
          className="flex-1 resize-none rounded-xl border bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-primary/50"
          style={{ borderColor: "rgba(140,180,240,0.2)", maxHeight: 120 }}
        />
        <button
          type="submit"
          disabled={!canSend}
          className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center text-white disabled:opacity-40"
          style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
        >
          →
        </button>
      </form>

      {/* Feed modal */}
      {feedOpen && (
        <Modal onClose={() => setFeedOpen(false)} title="Alimentar o ART com contexto">
          <textarea
            value={feedText}
            onChange={(e) => setFeedText(e.target.value)}
            placeholder="Cole ou digite: insight, trecho de aula, anotação, testemunho..."
            rows={8}
            className="w-full rounded-lg border bg-black/30 p-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
            style={{ borderColor: "rgba(140,180,240,0.2)" }}
          />
          <div className="mt-3 flex justify-end gap-2">
            <button onClick={() => setFeedOpen(false)} className="rounded-md border px-3 py-1.5 text-xs text-white/70">
              Cancelar
            </button>
            <button
              onClick={feedContext}
              className="rounded-md px-3 py-1.5 text-xs text-white"
              style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
            >
              Enviar para o ART
            </button>
          </div>
        </Modal>
      )}

      {/* Bookmark modal */}
      {bookmark && (
        <Modal onClose={() => setBookmark(null)} title="Salvar no Banco de Conhecimento">
          <label className="block text-xs text-white/70 mb-1">Título</label>
          <input
            value={bookmark.title}
            onChange={(e) => setBookmark({ ...bookmark, title: e.target.value })}
            className="w-full rounded-lg border bg-black/30 px-3 py-2 text-sm text-white"
            style={{ borderColor: "rgba(140,180,240,0.2)" }}
          />
          <label className="block text-xs text-white/70 mt-3 mb-1">Categoria</label>
          <div className="flex gap-2">
            {(["fe", "cocriacao"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setBookmark({ ...bookmark, category: c })}
                className={`flex-1 rounded-md border px-3 py-1.5 text-xs ${
                  bookmark.category === c ? "text-white" : "text-white/60"
                }`}
                style={{
                  borderColor: bookmark.category === c ? "#7F77DD" : "rgba(140,180,240,0.2)",
                  background: bookmark.category === c ? "rgba(127,119,221,0.2)" : "transparent",
                }}
              >
                {c === "fe" ? "Fé" : "Cocriação"}
              </button>
            ))}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setBookmark(null)} className="rounded-md border px-3 py-1.5 text-xs text-white/70">
              Cancelar
            </button>
            <button
              onClick={confirmSaveBookmark}
              className="rounded-md px-3 py-1.5 text-xs text-white"
              style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
            >
              Salvar no Banco
            </button>
          </div>
        </Modal>
      )}

      {/* Task suggestion */}
      {taskPrompt && (
        <Modal onClose={() => setTaskPrompt(null)} title="Adicionar tarefa?">
          <p className="text-sm text-white/85">
            ART detectou: <span className="font-medium">"{taskPrompt.title}"</span>
          </p>
          <p className="text-xs text-white/50 mt-1">Data: {taskPrompt.date}</p>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={() => setTaskPrompt(null)} className="rounded-md border px-3 py-1.5 text-xs text-white/70">
              Não
            </button>
            <button
              onClick={confirmAddTask}
              className="rounded-md px-3 py-1.5 text-xs text-white"
              style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
            >
              Adicionar
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Bubble({ msg, onBookmark }: { msg: Row; onBookmark: (cat: "fe" | "cocriacao") => void }) {
  const isArt = msg.role === "assistant";
  return (
    <div className={`flex gap-2 ${isArt ? "justify-start" : "justify-end"}`}>
      {isArt && (
        <div
          className="h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-xs text-white"
          style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
        >
          ✦
        </div>
      )}
      <div
        className="relative max-w-[80%] rounded-2xl px-3 py-2 text-[13px] whitespace-pre-wrap"
        style={
          isArt
            ? {
                background: "rgba(50,102,173,0.15)",
                border: "1px solid rgba(80,120,200,0.3)",
                color: "rgba(232,240,255,0.95)",
                lineHeight: 1.6,
              }
            : {
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "rgba(232,240,255,0.9)",
                lineHeight: 1.6,
              }
        }
      >
        {msg.content}
        {isArt && (
          <button
            onClick={() => onBookmark("fe")}
            title={msg.saved_to_banco ? "Salvo" : "Salvar no Banco"}
            className="absolute -top-2 -right-2 h-6 w-6 rounded-full text-[11px] flex items-center justify-center"
            style={{
              background: msg.saved_to_banco ? "rgba(29,158,117,0.3)" : "rgba(20,29,53,0.9)",
              border: "1px solid rgba(140,180,240,0.3)",
              color: "white",
            }}
          >
            🔖
          </button>
        )}
      </div>
      {!isArt && (
        <div
          className="h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-xs text-white/80"
          style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)" }}
        >
          eu
        </div>
      )}
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="flex gap-2 justify-start">
      <div
        className="h-7 w-7 shrink-0 rounded-full flex items-center justify-center text-xs text-white"
        style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
      >
        ✦
      </div>
      <div
        className="rounded-2xl px-4 py-3 flex items-center gap-1.5"
        style={{ background: "rgba(50,102,173,0.15)", border: "1px solid rgba(80,120,200,0.3)" }}
      >
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-2 w-2 rounded-full dot-pulse"
            style={{ background: "#7F77DD", animationDelay: `${i * 0.2}s` }}
          />
        ))}
      </div>
    </div>
  );
}

function Modal({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-4"
        style={{ background: "#141d35", borderColor: "rgba(80,120,200,0.3)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-sm font-semibold text-white mb-3">{title}</div>
        {children}
      </div>
    </div>
  );
}
