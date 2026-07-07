import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { HABITS } from "@/lib/habits";
import { startOfWeek, addDays, isoDate, todayISO } from "@/lib/date-utils";

const DAY_LABELS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

type DayLog = { date: string; sleep_hours: number | null; energy_rating: number | null };

export function WeekTab() {
  const monday = startOfWeek(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const today = todayISO();
  const todayDate = new Date();
  const [grid, setGrid] = useState<Map<string, boolean>>(new Map());
  const [logs, setLogs] = useState<Map<string, DayLog>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const from = isoDate(days[0]);
    const to = isoDate(days[6]);
    const [habitsRes, logsRes] = await Promise.all([
      supabase.from("habit_logs").select("*").gte("date", from).lte("date", to),
      supabase.from("daily_logs").select("date, sleep_hours, energy_rating").gte("date", from).lte("date", to),
    ]);
    const m = new Map<string, boolean>();
    (habitsRes.data ?? []).forEach((r: { date: string; habit_key: string; done: boolean }) =>
      m.set(`${r.date}|${r.habit_key}`, r.done),
    );
    setGrid(m);
    const lm = new Map<string, DayLog>();
    (logsRes.data ?? []).forEach((r) => lm.set(r.date, r as DayLog));
    setLogs(lm);
    setLoading(false);
  }


  const totalPossible = 7 * HABITS.length;
  let checks = 0;
  let coffeeDays = 0;
  for (const d of days) {
    if (d > todayDate) continue;
    for (const h of HABITS) {
      if (grid.get(`${isoDate(d)}|${h.key}`)) checks++;
    }
    if (grid.get(`${isoDate(d)}|sem_cafe`)) coffeeDays++;
  }
  const pct = Math.round((checks / totalPossible) * 100);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Semana</h1>

      <div className="grid grid-cols-3 gap-3">
        <ScoreCard label="Checks" value={String(checks)} />
        <ScoreCard label="% semana" value={`${pct}%`} />
        <ScoreCard label="Sem café" value={String(coffeeDays)} />
      </div>

      <SleepConstellation days={days} logs={logs} loading={loading} />



      <section className="card-elev p-4 overflow-x-auto">
        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">carregando…</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left font-normal text-muted-foreground pb-2 pr-2">Hábito</th>
                {days.map((d, i) => {
                  const isToday = isoDate(d) === today;
                  return (
                    <th key={i} className={`pb-2 text-center font-normal ${isToday ? "text-primary" : "text-muted-foreground"}`}>
                      <div>{DAY_LABELS[i]}</div>
                      <div className="text-[10px]">{d.getDate()}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {HABITS.map((h) => (
                <tr key={h.key}>
                  <td className="py-1 pr-2 text-foreground/90 whitespace-nowrap">
                    <span className="mr-1">{h.emoji}</span>{h.label}
                  </td>
                  {days.map((d, i) => {
                    const key = `${isoDate(d)}|${h.key}`;
                    const done = grid.get(key);
                    const isToday = isoDate(d) === today;
                    const isPast = d < todayDate && !isToday;
                    let cls = "border border-border bg-surface-2 text-muted-foreground";
                    let content: React.ReactNode = "";
                    if (done) { cls = "bg-success/20 border border-success/50 text-success"; content = "✓"; }
                    else if (isPast) { cls = "bg-destructive/10 border border-destructive/30 text-destructive/70"; content = "·"; }
                    if (isToday) cls += " ring-1 ring-primary";
                    return (
                      <td key={i} className="p-0.5">
                        <div className={`h-8 rounded flex items-center justify-center ${cls}`}>{content}</div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function ScoreCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-elev p-4">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
