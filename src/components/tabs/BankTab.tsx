import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Entry = {
  id: string;
  category: "fe" | "cocriacao";
  source: string | null;
  title: string;
  description: string | null;
  created_at: string;
};

const CAT = {
  fe: { label: "Fé", color: "text-success", bg: "bg-success/15", border: "border-success/40" },
  cocriacao: { label: "Cocriação", color: "text-purple", bg: "bg-purple/15", border: "border-purple/40" },
} as const;

export function BankTab() {
  const [items, setItems] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "fe" | "cocriacao">("all");
  const [form, setForm] = useState({ category: "fe" as "fe" | "cocriacao", source: "", title: "", description: "" });

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("knowledge_entries")
      .select("*")
      .order("created_at", { ascending: false });
    setItems((data as Entry[]) ?? []);
    setLoading(false);
  }

  async function save() {
    if (!form.title.trim()) return;
    const { data } = await supabase
      .from("knowledge_entries")
      .insert({
        category: form.category,
        source: form.source || null,
        title: form.title,
        description: form.description || null,
      })
      .select()
      .single();
    if (data) setItems((i) => [data as Entry, ...i]);
    setForm({ category: "fe", source: "", title: "", description: "" });
    setOpen(false);
  }

  async function remove(id: string) {
    await supabase.from("knowledge_entries").delete().eq("id", id);
    setItems((i) => i.filter((x) => x.id !== id));
  }

  const list = filter === "all" ? items : items.filter((i) => i.category === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Banco</h1>
        <button onClick={() => setOpen((o) => !o)}
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
          + Novo
        </button>
      </div>

      <div className="flex gap-2">
        {(["all", "fe", "cocriacao"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`rounded-full border px-3 py-1 text-xs ${filter === f ? "border-primary text-primary bg-primary/10" : "border-border text-muted-foreground"}`}>
            {f === "all" ? "Todos" : CAT[f].label}
          </button>
        ))}
      </div>

      {open && (
        <div className="card-elev p-4 space-y-3">
          <div className="flex gap-2">
            {(["fe", "cocriacao"] as const).map((c) => (
              <button key={c} onClick={() => setForm((f) => ({ ...f, category: c }))}
                className={`rounded-full border px-3 py-1 text-xs ${form.category === c ? `${CAT[c].border} ${CAT[c].color} ${CAT[c].bg}` : "border-border text-muted-foreground"}`}>
                {CAT[c].label}
              </button>
            ))}
          </div>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Título" className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-primary" />
          <input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}
            placeholder="Fonte (livro, autor, link...)" className="w-full rounded-md border border-border bg-surface-2 px-3 py-2 text-sm outline-none focus:border-primary" />
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Descrição..." rows={3}
            className="w-full rounded-md border border-border bg-surface-2 p-3 text-sm outline-none focus:border-primary" />
          <div className="flex gap-2">
            <button onClick={save} className="flex-1 rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground">Salvar</button>
            <button onClick={() => setOpen(false)} className="rounded-md border border-border px-3 text-xs text-muted-foreground">cancelar</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-8 text-center text-sm text-muted-foreground">carregando…</div>
      ) : (
        <ul className="space-y-3">
          {list.map((e) => {
            const c = CAT[e.category];
            return (
              <li key={e.id} className="card-elev p-4 group">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] ${c.border} ${c.color} ${c.bg}`}>{c.label}</span>
                      {e.source && <span className="text-[11px] text-muted-foreground truncate">{e.source}</span>}
                    </div>
                    <div className="mt-2 font-medium">{e.title}</div>
                    {e.description && <p className="mt-1 text-sm text-muted-foreground">{e.description}</p>}
                  </div>
                  <button onClick={() => remove(e.id)} className="opacity-0 group-hover:opacity-100 text-xs text-muted-foreground hover:text-destructive">×</button>
                </div>
              </li>
            );
          })}
          {list.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground">Nenhuma entrada ainda.</li>}
        </ul>
      )}
    </div>
  );
}
