import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { HABITS, type HabitKey } from "@/lib/habits";
import { formatLongPT } from "@/lib/date-utils";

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

export function DayEditor({ date, onClose }: { date: string; onClose: () => void }) {
  const [log, setLog] = useState<DailyLog | null>(null);
  const [habits, setHabits] = useState<Record<string, boolean>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [newTask, setNewTask] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => { void load(); /* eslint-disable-next-line */ }, [date]);

  async function load() {
    setLoading(true);
    const [logRes, habitsRes, tasksRes] = await Promise.all([
      supabase.from("daily_logs").select("*").eq("date", date).maybeSingle(),
      supabase.from("habit_logs").select("*").eq("date", date),
      supabase.from("daily_tasks").select("*").eq("date", date).order("created_at"),
    ]);
    let current = logRes.data as DailyLog | null;
    if (!current) {
      const { data } = await supabase.from("daily_logs").insert({ date }).select().single();
      current = data as DailyLog;
    }
    setLog(current);
    const map: Record<string, boolean> = {};
    for (const h of HABITS) map[h.key] = false;
    (habitsRes.data ?? []).forEach((h: { habit_key: string; done: boolean }) => {
      map[h.habit_key] = h.done;
    });
    setHabits(map);
    setTasks((tasksRes.data as Task[]) ?? []);
    setLoading(false);
  }

  async function toggleHabit(key: HabitKey) {
    const next = !habits[key];
    setHabits((h) => ({ ...h, [key]: next }));
    await supabase.from("habit_logs").upsert({ date, habit_key: key, done: next });
  }

  async function updateLog(fields: Partial<DailyLog>) {
    if (!log) return;
    setSaving(true);
    setLog({ ...log, ...fields });
    await supabase.from("daily_logs").update({ ...fields, updated_at: new Date().toISOString() }).eq("date", date);
    setSaving(false);
  }

  async function addTask() {
    const text = newTask.trim();
    if (!text) return;
    const { data } = await supabase.from("daily_tasks").insert({ date, text }).select().single();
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

  const sleepOptions = Array.from({ length: 17 }, (_, i) => 4 + i * 0.5);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-border bg-surface p-5 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold capitalize">{formatLongPT(new Date(date + "T12:00:00"))}</h2>
            <p className="text-xs text-muted-foreground">
              {log?.closed ? "Dia fechado · edite livremente" : "Editar dia"}
              {saving && " · salvando…"}
            </p>
          </div>
          <button onClick={onClose} className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
            fechar
          </button>
        </div>

        {loading || !log ? (
          <div className="py-10 text-center text-sm text-muted-foreground">carregando…</div>
        ) : (
          <>
            {/* Sono */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">🌙 Sono</h3>
                {log.sleep_hours != null && (
                  <span className="text-xs text-muted-foreground">{log.sleep_hours.toFixed(1)}h</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sleepOptions.map((h) => {
                  const active = log.sleep_hours === h;
                  return (
                    <button
                      key={h}
                      onClick={() => void updateLog({ sleep_hours: h })}
                      className={`h-8 min-w-[2.75rem] rounded-md border px-2 text-xs font-medium ${
                        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-foreground/80 hover:border-primary/60"
                      }`}
                    >
                      {h}h
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Hábitos */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Hábitos</h3>
              <div className="grid gap-1.5">
                {HABITS.map((h) => {
                  const done = habits[h.key];
                  return (
                    <button
                      key={h.key}
                      onClick={() => toggleHabit(h.key)}
                      className={`flex items-center gap-3 rounded-md border p-2.5 text-left text-sm transition-colors ${
                        done ? "border-success/40 bg-success/10" : "border-border bg-surface-2 hover:border-primary/60"
                      }`}
                    >
                      <span className={`h-5 w-5 rounded-full border flex items-center justify-center text-xs ${done ? "bg-success border-success text-white" : "border-border"}`}>
                        {done ? "✓" : ""}
                      </span>
                      <span>{h.emoji}</span>
                      <span className="flex-1">{h.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Escrita matinal */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">✍️ Escrita matinal</h3>
              <textarea
                value={log.morning_writing}
                onChange={(e) => setLog({ ...log, morning_writing: e.target.value })}
                onBlur={() => void updateLog({ morning_writing: log.morning_writing })}
                rows={4}
                placeholder="Escrita livre..."
                className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary"
              />
            </section>

            {/* Tarefas */}
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Tarefas</h3>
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
                    <button onClick={() => removeTask(t)} className="text-xs text-muted-foreground hover:text-destructive">×</button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <input
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") void addTask(); }}
                  placeholder="Adicionar tarefa..."
                  className="flex-1 rounded-md border border-border bg-surface-2 px-3 py-1.5 text-sm outline-none focus:border-primary"
                />
                <button onClick={addTask} className="rounded-md bg-primary px-3 text-sm text-primary-foreground">+</button>
              </div>
            </section>

            {/* Fechamento */}
            <section className="space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Fechamento</h3>
                {log.closed && <span className="text-xs text-success">✓ fechado</span>}
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Como foi o dia?</label>
                <textarea
                  value={log.day_reflection}
                  onChange={(e) => setLog({ ...log, day_reflection: e.target.value })}
                  onBlur={() => void updateLog({ day_reflection: log.day_reflection })}
                  rows={3}
                  className="mt-1 w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Gratidão</label>
                <textarea
                  value={log.gratitude}
                  onChange={(e) => setLog({ ...log, gratitude: e.target.value })}
                  onBlur={() => void updateLog({ gratitude: log.gratitude })}
                  rows={3}
                  className="mt-1 w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Energia</label>
                <div className="mt-2 flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      onClick={() => void updateLog({ energy_rating: n })}
                      className={`h-9 w-9 rounded-full border text-sm font-medium ${log.energy_rating === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2"}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <button
                onClick={() => void updateLog({ closed: !log.closed })}
                className={`w-full rounded-md py-2.5 text-sm font-medium ${
                  log.closed
                    ? "border border-border bg-surface-2 text-foreground/80"
                    : "bg-primary text-primary-foreground"
                }`}
              >
                {log.closed ? "Reabrir dia" : "Fechar o dia"}
              </button>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
