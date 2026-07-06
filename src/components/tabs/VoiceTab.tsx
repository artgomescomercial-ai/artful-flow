import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { generateAlterEgo } from "@/lib/alter-ego.functions";
import { HABITS } from "@/lib/habits";
import { todayISO, addDays, isoDate } from "@/lib/date-utils";

type Msg = { id: string; date: string; message: string; created_at: string };

export function VoiceTab() {
  const date = todayISO();
  const [msg, setMsg] = useState<Msg | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const call = useServerFn(generateAlterEgo);

  useEffect(() => { void load(); }, []);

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
  }

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const [habitsRes, logRes, plansRes, coffeeRes] = await Promise.all([
        supabase.from("habit_logs").select("*").eq("date", date),
        supabase.from("daily_logs").select("morning_writing").eq("date", date).maybeSingle(),
        supabase.from("plan_items").select("plan_key, done"),
        supabase
          .from("habit_logs")
          .select("date, done")
          .eq("habit_key", "sem_cafe")
          .gte("date", isoDate(addDays(new Date(), -90)))
          .order("date", { ascending: false }),
      ]);
      const habitsMap = new Map<string, boolean>();
      (habitsRes.data ?? []).forEach((h: { habit_key: string; done: boolean }) => habitsMap.set(h.habit_key, h.done));
      const habits = HABITS.map((h) => ({ label: h.label, done: habitsMap.get(h.key) ?? false }));

      let streak = 0;
      const set = new Map<string, boolean>();
      (coffeeRes.data ?? []).forEach((r: { date: string; done: boolean }) => set.set(r.date, r.done));
      let cur = new Date();
      for (let i = 0; i < 90; i++) {
        if (set.get(isoDate(cur))) streak++;
        else break;
        cur = addDays(cur, -1);
      }

      const plans: Record<string, { done: number; total: number }> = {
        mr: { done: 0, total: 0 },
        tech: { done: 0, total: 0 },
      };
      (plansRes.data ?? []).forEach((p: { plan_key: string; done: boolean }) => {
        if (!plans[p.plan_key]) plans[p.plan_key] = { done: 0, total: 0 };
        plans[p.plan_key].total++;
        if (p.done) plans[p.plan_key].done++;
      });

      const result = await call({
        data: {
          habits,
          daysWithoutCoffee: streak,
          morningWriting: logRes.data?.morning_writing ?? "",
          plansProgress: [
            { name: "MR / Audiovisual", done: plans.mr?.done ?? 0, total: plans.mr?.total ?? 0 },
            { name: "Trilha Tech", done: plans.tech?.done ?? 0, total: plans.tech?.total ?? 0 },
          ],
        },
      });

      const { data } = await supabase
        .from("alter_ego_messages")
        .insert({ date, message: result.message })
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

      <section className="alter-card p-5">
        <div className="alter-card-glow" />
        <header className="flex items-center gap-3">
          <div className="relative h-12 w-12 rounded-full flex items-center justify-center text-lg"
               style={{ background: "linear-gradient(135deg, #3266ad 0%, #7F77DD 100%)" }}>
            ✦
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <div className="font-semibold">Art — Versão Ideal</div>
              <span className="rounded-full bg-success/20 border border-success/40 px-2 py-0.5 text-[10px] text-success">Ativo</span>
            </div>
            <div className="text-xs text-muted-foreground">Alter ego · Mentor · Guia interno</div>
          </div>
        </header>

        <div className="mt-5">
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">carregando…</div>
          ) : generating ? (
            <div className="flex items-center justify-center gap-2 py-10">
              {[0, 1, 2].map((i) => (
                <span key={i}
                  className="h-2.5 w-2.5 rounded-full bg-primary dot-pulse"
                  style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </div>
          ) : msg ? (
            <div>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground/95">{msg.message}</p>
              <div className="mt-4 flex items-center justify-between border-t border-border/50 pt-3 text-xs text-muted-foreground">
                <span>{new Date(msg.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                <button onClick={generate} className="text-primary hover:underline">Gerar novamente</button>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center space-y-3">
              <div className="text-4xl">🪞</div>
              <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                Escute a versão ideal de você mesmo. Ele conhece seus hábitos, seu ritual e seus planos — e vai falar direto com você.
              </p>
              <button onClick={generate}
                className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                Ouvir a voz do alter ego
              </button>
            </div>
          )}
          {error && <div className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">{error}</div>}
        </div>
      </section>
    </div>
  );
}
