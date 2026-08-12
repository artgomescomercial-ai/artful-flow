import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { HABITS, type HabitKey } from "@/lib/habits";
import { todayISO, formatLongPT, addDays, isoDate } from "@/lib/date-utils";
import { suggestTasks, type ArtSuggestion } from "@/lib/task-suggestion.functions";

type DailyLog = {
  date: string;
  morning_writing: string;
  day_reflection: string;
  gratitude: string;
  energy_rating: number | null;
  sleep_hours: number | null;
  closed: boolean;
  ritual_done: boolean;
};

type Task = {
  id: string;
  date: string;
  text: string;
  done: boolean;
  rolled_over?: boolean;
  original_date?: string | null;
  rollover_count?: number;
  status?: string;
  categoria?: string | null;
  estimativa_min?: number | null;
  prioridade?: string;
  suggested_by_art?: boolean;
};

const CAT_STYLES: Record<string, { label: string; bg: string; fg: string }> = {
  mr:         { label: "MR",         bg: "#3266ad33", fg: "#8AB4FF" },
  tech:       { label: "Tech",       bg: "#7F77DD33", fg: "#B7B0FF" },
  cliente:    { label: "Cliente",    bg: "#BA751733", fg: "#F4C27A" },
  habito:     { label: "Hábito",     bg: "#1D9E7533", fg: "#7BE0BA" },
  pessoal:    { label: "Pessoal",    bg: "#6b728033", fg: "#C7CBD3" },
  financeiro: { label: "Financeiro", bg: "#EA761A33", fg: "#FFB77A" },
};

const WEEKDAYS_PT = ["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"];

export function TodayTab({ onOpenVoice }: { onOpenVoice?: () => void } = {}) {
  const date = todayISO();
  const [log, setLog] = useState<DailyLog | null>(null);
  const [habits, setHabits] = useState<Record<string, boolean>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [coffeeStreak, setCoffeeStreak] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rolloverBanner, setRolloverBanner] = useState<{ count: number; highlight: boolean } | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const [ritualMode, setRitualMode] = useState<"none" | "timer" | "text">("none");
  const [duration, setDuration] = useState(10);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const [writing, setWriting] = useState("");
  const [editing, setEditing] = useState(false);
  const [newTask, setNewTask] = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ART suggestion state
  const suggestTasksFn = useServerFn(suggestTasks);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<ArtSuggestion | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [addedIdx, setAddedIdx] = useState<Set<number>>(new Set());

  useEffect(() => { void bootstrap(); /* eslint-disable-next-line */ }, []);

  useEffect(() => {
    if (!rolloverBanner) return;
    const t = setTimeout(() => setRolloverBanner(null), 8000);
    return () => clearTimeout(t);
  }, [rolloverBanner]);

  async function bootstrap() {
    await runDailyRollover();
    await load();
  }

  async function runDailyRollover() {
    const yesterday = isoDate(addDays(new Date(), -1));
    const { data: already } = await supabase
      .from("daily_rollover_log")
      .select("date")
      .eq("date", date)
      .maybeSingle();
    if (already) return;

    const { data: yTasks } = await supabase
      .from("daily_tasks")
      .select("*")
      .eq("date", yesterday);
    const list = (yTasks as Task[] | null) ?? [];

    const pendentes = list.filter(
      (t) => !t.done && t.status !== "descartada" && t.status !== "expirada" && (t.rollover_count ?? 0) < 7,
    );
    const expiradas = list.filter(
      (t) => !t.done && t.status !== "descartada" && t.status !== "expirada" && (t.rollover_count ?? 0) >= 7,
    );

    if (expiradas.length) {
      await supabase
        .from("daily_tasks")
        .update({ status: "expirada" })
        .in("id", expiradas.map((t) => t.id));
    }

    if (pendentes.length) {
      const rows = pendentes.map((t) => ({
        date,
        text: t.text,
        done: false,
        rolled_over: true,
        original_date: t.original_date ?? yesterday,
        rollover_count: (t.rollover_count ?? 0) + 1,
        status: "ativa",
        categoria: t.categoria ?? null,
        estimativa_min: t.estimativa_min ?? null,
        prioridade: t.prioridade ?? "media",
        suggested_by_art: t.suggested_by_art ?? false,
      }));
      await supabase.from("daily_tasks").insert(rows);
      setRolloverBanner({ count: pendentes.length, highlight: false });
    }

    await supabase.from("daily_rollover_log").insert({ date });
  }

  async function load() {
    setLoading(true);
    const [logRes, habitsRes, tasksRes] = await Promise.all([
      supabase.from("daily_logs").select("*").eq("date", date).maybeSingle(),
      supabase.from("habit_logs").select("*").eq("date", date),
      supabase.from("daily_tasks").select("*").eq("date", date).order("created_at"),
    ]);
    let currentLog = logRes.data as DailyLog | null;
    if (!currentLog) {
      const { data } = await supabase
        .from("daily_logs")
        .insert({ date })
        .select()
        .single();
      currentLog = data as DailyLog;
    }
    setLog(currentLog);
    setWriting(currentLog?.morning_writing ?? "");

    const map: Record<string, boolean> = {};
    for (const h of HABITS) map[h.key] = false;
    (habitsRes.data ?? []).forEach((h: { habit_key: string; done: boolean }) => {
      map[h.habit_key] = h.done;
    });
    setHabits(map);
    setTasks((tasksRes.data as Task[]) ?? []);
    await computeCoffeeStreak();
    setLoading(false);
  }

  async function computeCoffeeStreak() {
    const from = isoDate(addDays(new Date(), -90));
    const { data } = await supabase
      .from("habit_logs")
      .select("date, done")
      .eq("habit_key", "sem_cafe")
      .gte("date", from)
      .order("date", { ascending: false });
    const set = new Map<string, boolean>();
    (data ?? []).forEach((r: { date: string; done: boolean }) => set.set(r.date, r.done));
    let streak = 0;
    let cursor = new Date();
    for (let i = 0; i < 90; i++) {
      const key = isoDate(cursor);
      if (set.get(key)) streak++;
      else break;
      cursor = addDays(cursor, -1);
    }
    setCoffeeStreak(streak);
  }

  async function toggleHabit(key: HabitKey) {
    const next = !habits[key];
    setHabits((h) => ({ ...h, [key]: next }));
    await supabase.from("habit_logs").upsert({ date, habit_key: key, done: next });
    if (key === "sem_cafe") await computeCoffeeStreak();
  }

  async function saveWriting(markRitual = true) {
    await supabase
      .from("daily_logs")
      .update({
        morning_writing: writing,
        ritual_done: markRitual ? true : log?.ritual_done ?? false,
        updated_at: new Date().toISOString(),
      })
      .eq("date", date);
    if (markRitual) {
      await supabase.from("habit_logs").upsert({ date, habit_key: "ritual", done: true });
      setHabits((h) => ({ ...h, ritual: true }));
    }
    setLog((l) => (l ? { ...l, morning_writing: writing, ritual_done: markRitual || l.ritual_done } : l));
    setEditing(false);
    setRitualMode("none");
  }

  function startTimer() {
    setRemaining(duration * 60);
    setRunning(true);
  }
  useEffect(() => {
    if (!running) return;
    timerRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setRunning(false);
          playAlarm();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [running]);

  function playAlarm() {
    try {
      const Ctx = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const play = (freq: number, start: number, dur: number) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = freq;
        o.type = "sine";
        o.connect(g);
        g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
        g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
        o.start(ctx.currentTime + start);
        o.stop(ctx.currentTime + start + dur);
      };
      play(880, 0, 0.4);
      play(660, 0.5, 0.4);
      play(880, 1.0, 0.6);
    } catch { /* ignore */ }
  }

  async function markRitualFromTimer() {
    await supabase
      .from("daily_logs")
      .update({ ritual_done: true, updated_at: new Date().toISOString() })
      .eq("date", date);
    await supabase.from("habit_logs").upsert({ date, habit_key: "ritual", done: true });
    setHabits((h) => ({ ...h, ritual: true }));
    setLog((l) => (l ? { ...l, ritual_done: true } : l));
    setRitualMode("none");
    setRunning(false);
  }

  async function addTask() {
    const text = newTask.trim();
    if (!text) return;
    const { data } = await supabase
      .from("daily_tasks")
      .insert({ date, text })
      .select()
      .single();
    if (data) setTasks((t) => [...t, data as Task]);
    setNewTask("");
  }
  async function toggleTask(t: Task) {
    await supabase.from("daily_tasks").update({ done: !t.done }).eq("id", t.id);
    setTasks((ts) => ts.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
  }
  async function removeTask(t: Task) {
    await supabase.from("daily_tasks").delete().eq("id", t.id);
    setTasks((ts) => ts.filter((x) => x.id !== t.id));
  }

  async function saveClose(fields: Partial<DailyLog>) {
    await supabase
      .from("daily_logs")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("date", date);
    setLog((l) => (l ? { ...l, ...fields } : l));
  }

  async function discardAllRollover() {
    const rolled = tasks.filter((t) => t.rolled_over && !t.done && t.status === "ativa");
    if (!rolled.length) return;
    await supabase
      .from("daily_tasks")
      .update({ status: "descartada" })
      .in("id", rolled.map((t) => t.id));
    setTasks((ts) => ts.map((t) => (rolled.find((r) => r.id === t.id) ? { ...t, status: "descartada" } : t)));
    setRolloverBanner(null);
  }

  async function generateSuggestion() {
    setSuggesting(true);
    setSuggestError(null);
    setAddedIdx(new Set());
    try {
      // Load context: plans, last ART message
      const [planItemsRes, lastMsgRes] = await Promise.all([
        supabase.from("plan_items").select("plan_key, done"),
        supabase
          .from("alter_ego_messages")
          .select("message")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      const items = (planItemsRes.data as { plan_key: string; done: boolean }[] | null) ?? [];
      const bucket = (kwRe: RegExp) => items.filter((i) => kwRe.test(i.plan_key));
      const mrItems = bucket(/mr|audiovisual/i);
      const techItems = bucket(/tech/i);
      const mrDone = mrItems.filter((i) => i.done).length;
      const techDone = techItems.filter((i) => i.done).length;

      const habitosMarcados = HABITS.filter((h) => habits[h.key]).map((h) => h.label);
      const pendentes = tasks
        .filter((t) => t.rolled_over && !t.done && t.status === "ativa")
        .map((t) => ({
          text: t.text,
          rollover_count: t.rollover_count ?? 0,
          original_date: t.original_date ?? null,
        }));

      const now = new Date();
      const result = await suggestTasksFn({
        data: {
          dateISO: date,
          diaDaSemana: WEEKDAYS_PT[now.getDay()],
          horaAtual: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
          habitosMarcados,
          tarefasPendentes: pendentes,
          etapaIdalina: "—",
          mrDone,
          mrTotal: mrItems.length,
          techDone,
          techTotal: techItems.length,
          ultimaMensagemART: lastMsgRes.data?.message ?? "",
        },
      });
      setSuggestion(result);
    } catch (e) {
      setSuggestError(e instanceof Error ? e.message : "Erro ao gerar sugestões.");
    } finally {
      setSuggesting(false);
    }
  }

  async function addSuggestionTask(idx: number) {
    if (!suggestion) return;
    const s = suggestion.tarefas[idx];
    if (!s) return;
    const { data } = await supabase
      .from("daily_tasks")
      .insert({
        date,
        text: s.texto,
        categoria: s.categoria,
        prioridade: s.prioridade,
        estimativa_min: Number(s.estimativa) || null,
        suggested_by_art: true,
      })
      .select()
      .single();
    if (data) setTasks((t) => [...t, data as Task]);
    setAddedIdx((prev) => new Set(prev).add(idx));
  }

  async function addAllSuggestions() {
    if (!suggestion) return;
    for (let i = 0; i < suggestion.tarefas.length; i++) {
      if (!addedIdx.has(i)) await addSuggestionTask(i);
    }
    setSuggestion(null);
  }

  const doneHabits = Object.values(habits).filter(Boolean).length;
  const ritualDone = log?.ritual_done ?? false;
  const showWritingBanner = ritualDone && !editing && writing.trim().length > 0;

  const activeTasks = tasks.filter((t) => t.status !== "descartada" && t.status !== "expirada");
  const rolledActive = activeTasks.filter((t) => t.rolled_over);
  const normalActive = activeTasks.filter((t) => !t.rolled_over);
  const archived = tasks.filter((t) => t.status === "descartada" || t.status === "expirada");

  if (loading) return <div className="py-16 text-center text-muted-foreground">Carregando…</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold capitalize">{formatLongPT(new Date())}</h1>
        <div className="flex flex-wrap gap-2">
          <span className="pill">☕ Sem café: dia {coffeeStreak}</span>
          <span className="pill">✓ {doneHabits}/{HABITS.length} hábitos hoje</span>
        </div>
        {onOpenVoice && (
          <button
            onClick={onOpenVoice}
            className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-white shadow-md transition-transform hover:scale-[1.02]"
            style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
          >
            🎙️ Ouvir a Voz
          </button>
        )}
      </header>

      {/* Sono */}
      <SleepCard log={log!} onSave={saveClose} />

      {/* Ritual */}
      <section className="card-elev p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Ritual matinal</h2>
          {ritualDone && <span className="text-xs text-success">✓ concluído</span>}
        </div>

        {showWritingBanner ? (
          <div className="rounded-lg border border-success/40 bg-success/10 p-4">
            <div className="text-xs uppercase tracking-wide text-success">Escrita salva</div>
            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground/90">{writing}</p>
            <button
              onClick={() => { setEditing(true); setRitualMode("text"); }}
              className="mt-3 text-xs text-primary hover:underline"
            >
              editar
            </button>
          </div>
        ) : ritualMode === "none" && !ritualDone ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <button onClick={() => setRitualMode("timer")} className="rounded-lg border border-border bg-surface-2 p-4 text-left hover:border-primary">
              <div className="text-sm font-medium">⏱️ Cronômetro</div>
              <div className="mt-1 text-xs text-muted-foreground">Escrita no caderno físico, alarme ao final</div>
            </button>
            <button onClick={() => setRitualMode("text")} className="rounded-lg border border-border bg-surface-2 p-4 text-left hover:border-primary">
              <div className="text-sm font-medium">✍️ Escrever no app</div>
              <div className="mt-1 text-xs text-muted-foreground">Texto livre direto aqui</div>
            </button>
          </div>
        ) : null}

        {ritualMode === "timer" && (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground">Duração: {duration} min</label>
              <input
                type="range" min={5} max={30} step={1}
                value={duration}
                disabled={running}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="mt-2 w-full accent-primary"
              />
            </div>
            <div className="text-center">
              <div className="text-5xl font-mono tabular-nums">
                {running || remaining > 0 ? formatMS(remaining) : formatMS(duration * 60)}
              </div>
            </div>
            <div className="flex gap-2">
              {!running && remaining === 0 && (
                <button onClick={startTimer} className="flex-1 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground">
                  Iniciar
                </button>
              )}
              {running && (
                <button onClick={() => setRunning(false)} className="flex-1 rounded-md bg-surface-2 py-2 text-sm border border-border">
                  Pausar
                </button>
              )}
              {!running && remaining === 0 && duration > 0 && (
                <button onClick={markRitualFromTimer} className="flex-1 rounded-md border border-success/50 bg-success/10 py-2 text-sm text-success">
                  Concluir ritual
                </button>
              )}
              <button onClick={() => { setRitualMode("none"); setRunning(false); setRemaining(0); }} className="rounded-md border border-border px-3 text-xs text-muted-foreground">
                cancelar
              </button>
            </div>
          </div>
        )}

        {ritualMode === "text" && (
          <div className="space-y-3">
            <textarea
              value={writing}
              onChange={(e) => setWriting(e.target.value)}
              rows={8}
              placeholder="Escreva livremente..."
              className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary"
            />
            <div className="flex gap-2">
              <button onClick={() => saveWriting(true)} className="flex-1 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground">
                Salvar
              </button>
              <button onClick={() => { setRitualMode("none"); setEditing(false); setWriting(log?.morning_writing ?? ""); }} className="rounded-md border border-border px-3 text-xs text-muted-foreground">
                cancelar
              </button>
            </div>
          </div>
        )}

        {/* Task list */}
        {(ritualDone || tasks.length > 0 || rolledActive.length > 0) && (
          <div className="border-t border-border pt-4 space-y-3">
            <div className="text-sm font-medium">Tarefas do dia</div>

            {rolloverBanner && rolledActive.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
                <span>↩ {rolloverBanner.count} tarefa{rolloverBanner.count > 1 ? "s" : ""} transferida{rolloverBanner.count > 1 ? "s" : ""} de ontem</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setRolloverBanner((b) => (b ? { ...b, highlight: true } : b)); setTimeout(() => setRolloverBanner(null), 4000); }}
                    className="rounded-md border border-border bg-surface-2 px-2 py-1 hover:border-primary"
                  >
                    Revisar
                  </button>
                  <button
                    onClick={() => void discardAllRollover()}
                    className="rounded-md border border-border bg-surface-2 px-2 py-1 text-muted-foreground hover:border-destructive hover:text-destructive"
                  >
                    Descartar todas
                  </button>
                </div>
              </div>
            )}

            {/* Add + suggest */}
            <div className="flex gap-2">
              <input
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void addTask(); }}
                placeholder="+ Adicionar tarefa..."
                className="flex-1 rounded-md border border-border bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-primary"
              />
              <button onClick={addTask} className="rounded-md bg-primary px-3 text-sm text-primary-foreground">+</button>
            </div>
            <button
              onClick={() => void generateSuggestion()}
              disabled={suggesting}
              className="w-full rounded-md py-2 text-xs font-medium text-white shadow-md transition-all disabled:opacity-60"
              style={{
                background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)",
                boxShadow: "0 0 18px -6px #7F77DD88",
              }}
            >
              {suggesting ? "✦ ART pensando…" : "✦ ART sugere o dia"}
            </button>
            {suggestError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">{suggestError}</div>
            )}

            {/* Suggestion card */}
            {suggestion && (
              <div
                className="rounded-lg border p-4 space-y-3"
                style={{
                  borderColor: "#7F77DD55",
                  background: "linear-gradient(135deg, #0e1628 0%, #141d35 100%)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ background: "#7F77DD22", color: "#B7B0FF" }}>
                    ✦ Sugerido pelo ART
                  </span>
                  <button onClick={() => { setSuggestion(null); setAddedIdx(new Set()); }} className="text-xs text-muted-foreground hover:text-foreground">
                    Ignorar sugestão
                  </button>
                </div>
                <blockquote className="text-sm italic text-foreground/90 border-l-2 border-primary/50 pl-3">
                  "{suggestion.saudacao}"
                </blockquote>
                <div className="rounded-md bg-primary/10 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">Foco do dia · </span>
                  <span className="font-medium text-foreground">{suggestion.foco_do_dia}</span>
                </div>
                <ul className="space-y-2">
                  {suggestion.tarefas.map((t, i) => {
                    const cat = CAT_STYLES[t.categoria] ?? CAT_STYLES.pessoal;
                    const added = addedIdx.has(i);
                    return (
                      <li key={i} className="flex items-start gap-2 rounded-md border border-border bg-surface-2/60 p-2">
                        <div className="flex-1 space-y-1">
                          <div className="text-sm">{t.texto}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="rounded px-1.5 py-0.5 font-medium" style={{ background: cat.bg, color: cat.fg }}>
                              {cat.label}
                            </span>
                            <span className="text-muted-foreground">~{t.estimativa} min · prioridade {t.prioridade}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => void addSuggestionTask(i)}
                          disabled={added}
                          className="rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-50"
                        >
                          {added ? "✓" : "+"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  onClick={() => void addAllSuggestions()}
                  className="w-full rounded-md border border-primary/50 bg-primary/20 py-2 text-xs font-medium text-primary hover:bg-primary/30"
                >
                  Adicionar todas
                </button>
              </div>
            )}

            {/* Rolled over first */}
            {rolledActive.length > 0 && (
              <ul className="space-y-1">
                {rolledActive.map((t) => (
                  <TaskItem
                    key={t.id}
                    t={t}
                    highlight={rolloverBanner?.highlight ?? false}
                    onToggle={() => toggleTask(t)}
                    onRemove={() => removeTask(t)}
                  />
                ))}
              </ul>
            )}

            {/* Normal tasks */}
            {normalActive.length > 0 && (
              <ul className="space-y-1">
                {normalActive.map((t) => (
                  <TaskItem
                    key={t.id}
                    t={t}
                    onToggle={() => toggleTask(t)}
                    onRemove={() => removeTask(t)}
                  />
                ))}
              </ul>
            )}

            {/* Archived */}
            {archived.length > 0 && (
              <div className="pt-2">
                <button
                  onClick={() => setShowArchived((s) => !s)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  {showArchived ? "▾" : "▸"} Arquivadas ({archived.length})
                </button>
                {showArchived && (
                  <ul className="mt-2 space-y-1 opacity-70">
                    {archived.map((t) => (
                      <li key={t.id} className="flex items-center gap-2 text-xs">
                        <span className="text-muted-foreground">
                          {t.status === "expirada" ? "⌛" : "🗑️"}
                        </span>
                        <span className="line-through text-muted-foreground flex-1">{t.text}</span>
                        <button onClick={() => removeTask(t)} className="text-muted-foreground hover:text-destructive">×</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Habits */}
      <section className="card-elev p-5">
        <h2 className="text-lg font-semibold">Hábitos de hoje</h2>
        <div className="mt-4 grid grid-cols-1 gap-2">
          {HABITS.map((h) => {
            const done = habits[h.key];
            return (
              <button
                key={h.key}
                onClick={() => toggleHabit(h.key)}
                className={`flex items-center gap-3 rounded-md border p-3 text-left transition-colors ${
                  done ? "border-success/40 bg-success/10" : "border-border bg-surface-2 hover:border-primary/60"
                }`}
              >
                <span className={`h-6 w-6 rounded-full border flex items-center justify-center text-xs ${done ? "bg-success border-success text-white" : "border-border"}`}>
                  {done ? "✓" : ""}
                </span>
                <span className="text-lg">{h.emoji}</span>
                <span className="text-sm font-medium flex-1">{h.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <CloseDay log={log!} onSave={saveClose} />
    </div>
  );
}

function TaskItem({
  t, onToggle, onRemove, highlight = false,
}: {
  t: Task;
  onToggle: () => void;
  onRemove: () => void;
  highlight?: boolean;
}) {
  const cat = t.categoria ? CAT_STYLES[t.categoria] : null;
  const rollLabel = t.rolled_over
    ? (t.rollover_count && t.rollover_count > 1 ? `↩ ${t.rollover_count}x` : "↩ ontem")
    : null;
  const tooltip = t.rolled_over && t.original_date
    ? `Transferida automaticamente de ${t.original_date}`
    : undefined;

  return (
    <li
      className={`flex items-center gap-2 group rounded-md px-1 py-0.5 ${
        highlight && t.rolled_over ? "border border-primary/60 bg-primary/5" : ""
      }`}
    >
      <button
        onClick={onToggle}
        className={`h-5 w-5 rounded border flex items-center justify-center text-xs ${
          t.done ? "bg-success/20 border-success text-success" : "border-border"
        }`}
      >
        {t.done ? "✓" : ""}
      </button>
      <div className="flex-1 min-w-0">
        <div className={`text-sm ${t.done ? "line-through text-muted-foreground" : ""} ${t.rolled_over ? "italic" : ""}`}>
          {t.rolled_over && <span className="mr-1">↩</span>}
          {t.text}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
          {rollLabel && (
            <span title={tooltip} className="rounded bg-primary/15 px-1 py-0.5 text-primary">
              {rollLabel}
            </span>
          )}
          {cat && (
            <span className="rounded px-1.5 py-0.5 font-medium" style={{ background: cat.bg, color: cat.fg }}>
              {cat.label}
            </span>
          )}
          {t.estimativa_min ? <span>~{t.estimativa_min}min</span> : null}
          {t.suggested_by_art && <span className="text-[#B7B0FF]">✦</span>}
        </div>
      </div>
      <button onClick={onRemove} className="opacity-0 group-hover:opacity-100 text-xs text-muted-foreground hover:text-destructive">×</button>
    </li>
  );
}

function CloseDay({ log, onSave }: { log: DailyLog; onSave: (f: Partial<DailyLog>) => Promise<void> }) {
  const [reflection, setReflection] = useState(log.day_reflection);
  const [gratitude, setGratitude] = useState(log.gratitude);
  const [energy, setEnergy] = useState<number | null>(log.energy_rating);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setReflection(log.day_reflection);
    setGratitude(log.gratitude);
    setEnergy(log.energy_rating);
  }, [log]);

  async function close() {
    setSaving(true);
    await onSave({ day_reflection: reflection, gratitude, energy_rating: energy, closed: true });
    setSaving(false);
  }

  return (
    <section className="card-elev p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Fechar o dia</h2>
        {log.closed && <span className="text-xs text-success">✓ fechado</span>}
      </div>
      <div className="space-y-3">
        <div>
          <label className="text-xs text-muted-foreground">Como foi o dia?</label>
          <textarea value={reflection} onChange={(e) => setReflection(e.target.value)} rows={3}
            className="mt-1 w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Pelo que sou grato?</label>
          <textarea value={gratitude} onChange={(e) => setGratitude(e.target.value)} rows={3}
            className="mt-1 w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary" />
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Energia hoje</label>
          <div className="mt-2 flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setEnergy(n)}
                className={`h-10 w-10 rounded-full border text-sm font-medium ${energy === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2"}`}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <button onClick={close} disabled={saving}
          className="w-full rounded-md bg-primary py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-50">
          {log.closed ? "Atualizar fechamento" : "Fechar o dia"}
        </button>
      </div>
    </section>
  );
}

function SleepCard({ log, onSave }: { log: DailyLog; onSave: (f: Partial<DailyLog>) => Promise<void> }) {
  const [hours, setHours] = useState<number | null>(log.sleep_hours);
  const [saving, setSaving] = useState(false);

  useEffect(() => { setHours(log.sleep_hours); }, [log.sleep_hours]);

  const options = Array.from({ length: 17 }, (_, i) => 4 + i * 0.5);

  async function save(next: number) {
    setHours(next);
    setSaving(true);
    await onSave({ sleep_hours: next });
    setSaving(false);
  }

  return (
    <section className="card-elev p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">🌙 Sono</h2>
        {hours != null && (
          <span className="text-xs text-muted-foreground">
            {hours.toFixed(1)}h {saving ? "…" : ""}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Quantas horas você dormiu na noite passada?</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((h) => {
          const active = hours === h;
          return (
            <button
              key={h}
              onClick={() => void save(h)}
              className={`h-9 min-w-[3rem] rounded-md border px-2 text-xs font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface-2 text-foreground/80 hover:border-primary/60"
              }`}
            >
              {h}h
            </button>
          );
        })}
      </div>
    </section>
  );
}

function formatMS(total: number): string {
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
