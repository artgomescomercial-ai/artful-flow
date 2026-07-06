import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Item = { id: string; plan_key: string; order_index: number; text: string; done: boolean };

const PLANS = [
  { key: "mr", title: "MR / Audiovisual", accent: "text-primary", border: "border-primary/40" },
  { key: "tech", title: "Trilha Tech — Python + n8n", accent: "text-purple", border: "border-purple/40" },
] as const;

export function PlansTab() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("plan_items")
      .select("*")
      .order("plan_key")
      .order("order_index");
    setItems((data as Item[]) ?? []);
    setLoading(false);
  }

  async function toggle(i: Item) {
    await supabase.from("plan_items").update({ done: !i.done }).eq("id", i.id);
    setItems((xs) => xs.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Planos</h1>
      {loading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">carregando…</div>
      ) : (
        PLANS.map((p) => {
          const list = items.filter((i) => i.plan_key === p.key);
          const done = list.filter((i) => i.done).length;
          const pct = list.length ? Math.round((done / list.length) * 100) : 0;
          return (
            <section key={p.key} className={`card-elev p-5 border-t-2 ${p.border}`}>
              <div className="flex items-center justify-between">
                <h2 className={`text-lg font-semibold ${p.accent}`}>{p.title}</h2>
                <span className="text-xs text-muted-foreground">{done}/{list.length}</span>
              </div>
              <div className="mt-3 h-2 w-full rounded-full bg-surface-2 overflow-hidden">
                <div
                  className={`h-full ${p.key === "mr" ? "bg-primary" : "bg-purple"}`}
                  style={{ width: `${pct}%`, transition: "width 300ms" }}
                />
              </div>
              <ul className="mt-4 space-y-1">
                {list.map((i) => (
                  <li key={i.id}>
                    <button onClick={() => toggle(i)}
                      className={`w-full flex items-center gap-3 rounded-md border p-3 text-left text-sm transition-colors ${
                        i.done ? "border-success/30 bg-success/5 text-muted-foreground" : "border-border bg-surface-2 hover:border-primary/50"
                      }`}>
                      <span className={`h-5 w-5 rounded border flex items-center justify-center text-xs shrink-0 ${
                        i.done ? "bg-success border-success text-white" : "border-border"
                      }`}>
                        {i.done ? "✓" : ""}
                      </span>
                      <span className={i.done ? "line-through" : ""}>{i.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}
