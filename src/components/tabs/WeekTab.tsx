import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { HABITS } from "@/lib/habits";
import { startOfWeek, addDays, isoDate, todayISO } from "@/lib/date-utils";
import { DayEditor } from "@/components/DayEditor";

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
  const [editingDate, setEditingDate] = useState<string | null>(null);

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
                  const iso = isoDate(d);
                  const isToday = iso === today;
                  return (
                    <th key={i} className="pb-2 text-center font-normal">
                      <button
                        onClick={() => setEditingDate(iso)}
                        className={`w-full rounded-md py-1 hover:bg-surface-2 transition-colors ${isToday ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
                        title="Editar este dia"
                      >
                        <div>{DAY_LABELS[i]}</div>
                        <div className="text-[10px]">{d.getDate()}</div>
                      </button>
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
                        <button
                          onClick={() => setEditingDate(isoDate(d))}
                          className={`h-8 w-full rounded flex items-center justify-center hover:opacity-80 transition-opacity ${cls}`}
                          title="Editar este dia"
                        >
                          {content}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p className="text-center text-[11px] text-muted-foreground">
        Toque em qualquer dia para revisar ou ajustar
      </p>

      {editingDate && (
        <DayEditor
          date={editingDate}
          onClose={() => { setEditingDate(null); void load(); }}
        />
      )}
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

function moodColor(energy: number | null): string {
  if (!energy) return "#8b949e";
  // 1 = destructive red → 5 = purple accent
  const palette = ["#da3633", "#d97757", "#e5c454", "#1D9E75", "#7F77DD"];
  return palette[Math.max(0, Math.min(4, energy - 1))];
}

function SleepConstellation({
  days,
  logs,
  loading,
}: {
  days: Date[];
  logs: Map<string, { date: string; sleep_hours: number | null; energy_rating: number | null }>;
  loading: boolean;
}) {
  const today = todayISO();

  // Chart geometry
  const W = 640;
  const H = 240;
  const padL = 36;
  const padR = 16;
  const padT = 20;
  const padB = 32;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const yMin = 3;
  const yMax = 12;
  const yTicks = [4, 6, 8, 10, 12];
  const xFor = (i: number) => padL + (innerW * i) / 6;
  const yFor = (h: number) => padT + innerH * (1 - (h - yMin) / (yMax - yMin));

  const points = days.map((d, i) => {
    const rec = logs.get(isoDate(d));
    const h = rec?.sleep_hours ?? null;
    const e = rec?.energy_rating ?? null;
    return h != null ? { i, x: xFor(i), y: yFor(h), h, e, date: isoDate(d) } : null;
  });

  const withData = points.filter((p): p is NonNullable<typeof p> => p != null);

  // Avg
  const avg =
    withData.length > 0
      ? withData.reduce((s, p) => s + p.h, 0) / withData.length
      : null;

  return (
    <section className="card-elev p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">🌌 Constelação do sono</h2>
          <p className="text-[11px] text-muted-foreground">
            Horas de sono · cor = humor (energia do dia)
          </p>
        </div>
        {avg != null && (
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Média</div>
            <div className="text-lg font-semibold">{avg.toFixed(1)}h</div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">carregando…</div>
      ) : (
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full min-w-[520px]"
            style={{ background: "radial-gradient(ellipse at top, #101a2e 0%, #0d1117 70%)", borderRadius: 12 }}
          >
            {/* Stars background */}
            {Array.from({ length: 30 }).map((_, i) => {
              const sx = (i * 97) % W;
              const sy = (i * 53) % H;
              const op = 0.15 + ((i * 7) % 30) / 100;
              return <circle key={`s${i}`} cx={sx} cy={sy} r={0.6} fill="#e6edf3" opacity={op} />;
            })}

            {/* Y grid + labels */}
            {yTicks.map((t) => (
              <g key={t}>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={yFor(t)}
                  y2={yFor(t)}
                  stroke="#30363d"
                  strokeDasharray="2 4"
                  opacity={0.5}
                />
                <text x={padL - 6} y={yFor(t) + 3} textAnchor="end" fontSize="9" fill="#8b949e">
                  {t}h
                </text>
              </g>
            ))}

            {/* X labels */}
            {days.map((d, i) => {
              const isToday = isoDate(d) === today;
              return (
                <text
                  key={i}
                  x={xFor(i)}
                  y={H - padB + 16}
                  textAnchor="middle"
                  fontSize="10"
                  fill={isToday ? "#7F77DD" : "#8b949e"}
                  fontWeight={isToday ? 600 : 400}
                >
                  {DAY_LABELS[i]}
                </text>
              );
            })}

            {/* Constellation lines */}
            {withData.length > 1 &&
              withData.slice(0, -1).map((p, idx) => {
                const n = withData[idx + 1];
                return (
                  <line
                    key={`l${idx}`}
                    x1={p.x}
                    y1={p.y}
                    x2={n.x}
                    y2={n.y}
                    stroke="#7F77DD"
                    strokeOpacity={0.35}
                    strokeWidth={1}
                  />
                );
              })}

            {/* Stars (data points) */}
            {withData.map((p) => {
              const r = 4 + (p.e ?? 3) * 1.2;
              const color = moodColor(p.e);
              return (
                <g key={p.date}>
                  <circle cx={p.x} cy={p.y} r={r + 4} fill={color} opacity={0.15} />
                  <circle cx={p.x} cy={p.y} r={r} fill={color}>
                    <title>{`${p.date} · ${p.h}h · energia ${p.e ?? "—"}`}</title>
                  </circle>
                  <text
                    x={p.x}
                    y={p.y - r - 4}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#e6edf3"
                    opacity={0.8}
                  >
                    {p.h}h
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
        <span className="uppercase tracking-wide">Humor:</span>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="inline-flex items-center gap-1">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ background: moodColor(n) }}
            />
            {n}
          </span>
        ))}
      </div>
    </section>
  );
}

