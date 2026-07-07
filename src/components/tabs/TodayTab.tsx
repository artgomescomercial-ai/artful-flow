import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { HABITS, type HabitKey } from "@/lib/habits";
import { todayISO, formatLongPT, addDays, isoDate } from "@/lib/date-utils";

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


type Task = { id: string; date: string; text: string; done: boolean };

export function TodayTab({ onOpenVoice }: { onOpenVoice?: () => void } = {}) {
  const date = todayISO();
  const [log, setLog] = useState<DailyLog | null>(null);
  const [habits, setHabits] = useState<Record<string, boolean>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [coffeeStreak, setCoffeeStreak] = useState(0);
  const [loading, setLoading] = useState(true);

  const [ritualMode, setRitualMode] = useState<"none" | "timer" | "text">("none");
  const [duration, setDuration] = useState(10);
  const [remaining, setRemaining] = useState(0);
  const [running, setRunning] = useState(false);
  const [writing, setWriting] = useState("");
  const [editing, setEditing] = useState(false);
  const [newTask, setNewTask] = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => { void load(); /* eslint-disable-next-line */ }, []);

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
    // Fetch last 90 habit_logs for sem_cafe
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
    } catch {}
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

  const doneHabits = Object.values(habits).filter(Boolean).length;
  const ritualDone = log?.ritual_done ?? false;
  const showWritingBanner = ritualDone && !editing && writing.trim().length > 0;

  if (loading) return <div className="py-16 text-center text-muted-foreground">Carregando…</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-3">
        <h1 className="text-2xl font-semibold capitalize">{formatLongPT(new Date())}</h1>
        <div className="flex flex-wrap gap-2">
          <span className="pill">☕ Sem café: dia {coffeeStreak}</span>
          <span className="pill">✓ {doneHabits}/7 hábitos hoje</span>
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

        {/* Task list appears once ritual concluded or writing exists */}
        {(ritualDone || tasks.length > 0) && (
          <div className="border-t border-border pt-4 space-y-2">
            <div className="text-sm font-medium">Tarefas do dia</div>
            <ul className="space-y-1">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2 group">
                  <button
                    onClick={() => toggleTask(t)}
                    className={`h-5 w-5 rounded border flex items-center justify-center text-xs ${t.done ? "bg-success/20 border-success text-success" : "border-border"}`}
                  >
                    {t.done ? "✓" : ""}
                  </button>
                  <span className={`flex-1 text-sm ${t.done ? "line-through text-muted-foreground" : ""}`}>{t.text}</span>
                  <button onClick={() => removeTask(t)} className="opacity-0 group-hover:opacity-100 text-xs text-muted-foreground hover:text-destructive">×</button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2 pt-1">
              <input
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void addTask(); }}
                placeholder="Adicionar tarefa..."
                className="flex-1 rounded-md border border-border bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-primary"
              />
              <button onClick={addTask} className="rounded-md bg-primary px-3 text-sm text-primary-foreground">+</button>
            </div>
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

      {/* Close day */}
      <CloseDay log={log!} onSave={saveClose} />
    </div>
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

  const options = Array.from({ length: 17 }, (_, i) => 4 + i * 0.5); // 4.0 .. 12.0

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
              {h % 1 === 0 ? `${h}h` : `${h}h`}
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
