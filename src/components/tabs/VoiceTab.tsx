import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { generateAlterEgo } from "@/lib/alter-ego.functions";
import { HABITS } from "@/lib/habits";
import { todayISO, addDays, isoDate } from "@/lib/date-utils";
import { ArtChat } from "./ArtChat";


type Msg = { id: string; date: string; message: string; created_at: string };

function partOfDay(): "manhã" | "tarde" | "noite" {
  const h = new Date().getHours();
  if (h < 12) return "manhã";
  if (h < 18) return "tarde";
  return "noite";
}

export function VoiceTab({ autoGenerate = false }: { autoGenerate?: boolean }) {
  const date = todayISO();
  const [subTab, setSubTab] = useState<"mensagem" | "chat">("mensagem");
  const [msg, setMsg] = useState<Msg | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const call = useServerFn(generateAlterEgo);


  useEffect(() => {
    void (async () => {
      const found = await load();
      if (!found && autoGenerate) void generate();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("alter_ego_messages")
      .select("*")
      .eq("date", date)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setMsg((data as Msg) ?? null);
    setLoading(false);
    return !!data;
  }

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const from7 = isoDate(addDays(new Date(), -6));
      const from90 = isoDate(addDays(new Date(), -90));
      const [habitsRes, logRes, plansRes, coffeeRes, weekHabitsRes, weekLogsRes] = await Promise.all([
        supabase.from("habit_logs").select("*").eq("date", date),
        supabase.from("daily_logs").select("morning_writing, ritual_done").eq("date", date).maybeSingle(),
        supabase.from("plan_items").select("plan_key, done"),
        supabase
          .from("habit_logs")
          .select("date, done")
          .eq("habit_key", "sem_cafe")
          .gte("date", from90)
          .order("date", { ascending: false }),
        supabase.from("habit_logs").select("date, habit_key, done").gte("date", from7),
        supabase.from("daily_logs").select("date, ritual_done").gte("date", from7),
      ]);

      const habitsMap = new Map<string, boolean>();
      (habitsRes.data ?? []).forEach((h: { habit_key: string; done: boolean }) =>
        habitsMap.set(h.habit_key, h.done),
      );
      const habitsDone = HABITS.filter((h) => habitsMap.get(h.key)).map((h) => ({ label: h.label, done: true }));
      const habitsPending = HABITS.filter((h) => !habitsMap.get(h.key)).map((h) => ({ label: h.label, done: false }));

      // coffee streak
      let streak = 0;
      const coffeeSet = new Map<string, boolean>();
      (coffeeRes.data ?? []).forEach((r: { date: string; done: boolean }) => coffeeSet.set(r.date, r.done));
      let cur = new Date();
      for (let i = 0; i < 90; i++) {
        if (coffeeSet.get(isoDate(cur))) streak++;
        else break;
        cur = addDays(cur, -1);
      }

      // plans
      const plans: Record<string, { done: number; total: number }> = {
        mr: { done: 0, total: 0 },
        tech: { done: 0, total: 0 },
      };
      (plansRes.data ?? []).forEach((p: { plan_key: string; done: boolean }) => {
        if (!plans[p.plan_key]) plans[p.plan_key] = { done: 0, total: 0 };
        plans[p.plan_key].total++;
        if (p.done) plans[p.plan_key].done++;
      });

      // weekly summary
      const perHabit: Record<string, { done: number; total: number }> = {};
      const perDay = new Map<string, number>();
      (weekHabitsRes.data ?? []).forEach((r: { date: string; habit_key: string; done: boolean }) => {
        if (!perHabit[r.habit_key]) perHabit[r.habit_key] = { done: 0, total: 0 };
        perHabit[r.habit_key].total++;
        if (r.done) {
          perHabit[r.habit_key].done++;
          perDay.set(r.date, (perDay.get(r.date) ?? 0) + 1);
        }
      });
      const totalDays = Math.max(1, new Set((weekHabitsRes.data ?? []).map((r) => r.date)).size);
      const avgHabitsPerDay =
        Array.from(perDay.values()).reduce((a, b) => a + b, 0) / totalDays;
      const habitStats = HABITS.map((h) => {
        const s = perHabit[h.key];
        const ratio = s && s.total ? s.done / s.total : 0;
        return { label: h.label, ratio };
      });
      const sorted = [...habitStats].sort((a, b) => b.ratio - a.ratio);
      const mostConsistent = sorted[0]?.label ?? "—";
      const leastConsistent = sorted[sorted.length - 1]?.label ?? "—";
      const ritualDaysOutOf7 = (weekLogsRes.data ?? []).filter(
        (r: { ritual_done: boolean }) => r.ritual_done,
      ).length;

      const result = await call({
        data: {
          dateISO: date,
          partOfDay: partOfDay(),
          habitsDone,
          habitsPending,
          ritualDone: logRes.data?.ritual_done ?? false,
          daysWithoutCoffee: streak,
          morningWriting: logRes.data?.morning_writing ?? "",
          plansProgress: [
            { name: "MR / Audiovisual", done: plans.mr?.done ?? 0, total: plans.mr?.total ?? 0 },
            { name: "Trilha Tech", done: plans.tech?.done ?? 0, total: plans.tech?.total ?? 0 },
          ],
          weeklySummary: {
            avgHabitsPerDay,
            mostConsistent,
            leastConsistent,
            coffeeStreak: streak,
            ritualDaysOutOf7,
          },
        },
      });

      const { data } = await supabase
        .from("alter_ego_messages")
        .insert({ date, message: result.message, context: result.context })
        .select()
        .single();
      setMsg(data as Msg);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">A Voz</h1>

      <div className="flex gap-2 rounded-xl border border-border bg-surface/50 p-1">
        <button
          onClick={() => setSubTab("mensagem")}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            subTab === "mensagem" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          ✦ Mensagem do dia
        </button>
        <button
          onClick={() => setSubTab("chat")}
          className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
            subTab === "chat" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          💬 Conversar com ART
        </button>
      </div>

      {subTab === "chat" ? (
        <ArtChat />
      ) : (
      <section

        className="relative overflow-hidden rounded-2xl border p-6"
        style={{
          background: "linear-gradient(160deg, #0e1628 0%, #141d35 100%)",
          borderColor: "rgba(80,120,200,0.2)",
          boxShadow: "0 1px 0 rgba(140,180,240,0.15) inset, 0 20px 40px -20px rgba(0,0,0,0.5)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: "linear-gradient(90deg, transparent, rgba(140,180,240,0.5), transparent)" }}
        />

        <header className="flex items-center gap-3">
          <div
            className="relative h-12 w-12 rounded-full flex items-center justify-center text-lg text-white shadow-lg"
            style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
          >
            ✦
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <div className="font-semibold">ART</div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 border border-success/40 px-2 py-0.5 text-[10px] text-success">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-success opacity-75 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
                </span>
                Ativo
              </span>
            </div>
            <div className="text-xs text-muted-foreground">Alter ego · Mentor · Guia interno</div>
          </div>
        </header>

        <div className="mt-6">
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">carregando…</div>
          ) : generating ? (
            <div className="py-10 flex flex-col items-center gap-4">
              <div className="flex items-center gap-2">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-2.5 w-2.5 rounded-full dot-pulse"
                    style={{ background: "#7F77DD", animationDelay: `${i * 0.2}s` }}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Analisando seu progresso e preparando a mensagem...</p>
            </div>
          ) : msg ? (
            <div>
              <p
                className="whitespace-pre-wrap text-[14px]"
                style={{ color: "rgba(232,240,255,0.9)", lineHeight: 1.85 }}
              >
                {msg.message}
              </p>
              <div
                className="mt-5 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground"
                style={{ borderColor: "rgba(80,120,200,0.15)" }}
              >
                <span>
                  {new Date(msg.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </span>
                <button onClick={generate} className="text-primary hover:underline">
                  Gerar novamente
                </button>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center space-y-4">
              <div className="text-5xl">🪞</div>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto leading-relaxed">
                ART está esperando. Mostre os dados do dia e receba a orientação.
              </p>
              <button
                onClick={generate}
                className="mt-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-transform hover:scale-[1.02]"
                style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}
              >
                Ouvir a voz do alter ego
              </button>
            </div>
          )}
          {error && (
            <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}
        </div>
      </section>
      )}

    </div>
  );
}
