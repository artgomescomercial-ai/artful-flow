import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, GripVertical, MessageSquareText, Pencil, Plus, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ACTIVE_PROJECTS, type ProjectKey } from "@/lib/projects";

type Item = {
  id: string;
  plan_key: string;
  order_index: number;
  text: string;
  done: boolean;
  note: string;
};

const ACCENTS = {
  primary: { border: "border-t-primary", text: "text-primary", fill: "bg-primary", soft: "bg-primary/10" },
  purple: { border: "border-t-purple", text: "text-purple", fill: "bg-purple", soft: "bg-purple/10" },
  success: { border: "border-t-success", text: "text-success", fill: "bg-success", soft: "bg-success/10" },
} as const;

export function PlansTab() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [noteId, setNoteId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [addingTo, setAddingTo] = useState<ProjectKey | null>(null);
  const [newText, setNewText] = useState("");
  const [draggingId, setDraggingId] = useState<string | null>(null);

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from("plan_items").select("*").order("plan_key").order("order_index");
    setItems((data as Item[]) ?? []);
    setLoading(false);
  }

  async function toggle(item: Item) {
    const done = !item.done;
    setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, done } : entry));
    await supabase.from("plan_items").update({ done }).eq("id", item.id);
  }

  async function addItem(planKey: ProjectKey) {
    const text = newText.trim();
    if (!text) return;
    const orderIndex = Math.max(0, ...items.filter((item) => item.plan_key === planKey).map((item) => item.order_index)) + 1;
    const { data } = await supabase.from("plan_items").insert({ plan_key: planKey, order_index: orderIndex, text }).select().single();
    if (data) setItems((current) => [...current, data as Item]);
    setNewText("");
    setAddingTo(null);
  }

  async function saveText(item: Item) {
    const text = editingText.trim();
    if (!text) return;
    setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, text } : entry));
    setEditingId(null);
    await supabase.from("plan_items").update({ text }).eq("id", item.id);
  }

  async function saveNote(item: Item) {
    const note = noteText.trim();
    setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, note } : entry));
    setNoteId(null);
    await supabase.from("plan_items").update({ note }).eq("id", item.id);
  }

  async function reorder(planKey: ProjectKey, draggedId: string, targetId: string) {
    if (draggedId === targetId) return;
    const projectItems = items.filter((item) => item.plan_key === planKey).sort((a, b) => a.order_index - b.order_index);
    const from = projectItems.findIndex((item) => item.id === draggedId);
    const to = projectItems.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const reordered = [...projectItems];
    const [moved] = reordered.splice(from, 1);
    if (!moved) return;
    reordered.splice(to, 0, moved);
    const next = reordered.map((item, index) => ({ ...item, order_index: index + 1 }));
    const byId = new Map(next.map((item) => [item.id, item]));
    setItems((current) => current.map((item) => byId.get(item.id) ?? item));
    await Promise.all(next.map((item) => supabase.from("plan_items").update({ order_index: item.order_index }).eq("id", item.id)));
  }

  async function move(item: Item, direction: -1 | 1) {
    const list = items.filter((entry) => entry.plan_key === item.plan_key).sort((a, b) => a.order_index - b.order_index);
    const index = list.findIndex((entry) => entry.id === item.id);
    const target = list[index + direction];
    if (!target) return;
    await reorder(item.plan_key as ProjectKey, item.id, target.id);
  }

  const activeKeys = useMemo(() => new Set(ACTIVE_PROJECTS.map((project) => project.key)), []);
  const activeItems = items.filter((item) => activeKeys.has(item.plan_key as ProjectKey));
  const totalDone = activeItems.filter((item) => item.done).length;
  const totalPct = activeItems.length ? Math.round((totalDone / activeItems.length) * 100) : 0;

  if (loading) return <div className="py-16 text-center text-sm text-muted-foreground">Carregando…</div>;

  return (
    <div className="space-y-7">
      <header className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase text-muted-foreground">Mapa de execução</p>
          <h1 className="mt-1 text-2xl font-semibold">Projetos ativos</h1>
        </div>
        <div className="card-elev p-4">
          <div className="flex items-end justify-between gap-4">
            <div><p className="text-xs text-muted-foreground">Progresso geral</p><p className="mt-1 text-2xl font-semibold">{totalDone}<span className="text-sm font-normal text-muted-foreground">/{activeItems.length} etapas</span></p></div>
            <span className="text-lg font-semibold text-primary">{totalPct}%</span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${totalPct}%` }} /></div>
        </div>
      </header>

      {([
        { key: "construction", title: "Em construção", subtitle: "Projetos ganhando forma" },
        { key: "running", title: "Rodando", subtitle: "Operações em andamento" },
      ] as const).map((section) => (
        <section key={section.key} className="space-y-3">
          <div className="flex items-baseline justify-between gap-3 border-b border-border pb-2">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            <span className="text-xs text-muted-foreground">{section.subtitle}</span>
          </div>
          <div className="space-y-4">
            {ACTIVE_PROJECTS.filter((project) => project.section === section.key).map((project) => {
              const projectItems = items.filter((item) => item.plan_key === project.key).sort((a, b) => a.order_index - b.order_index);
              const done = projectItems.filter((item) => item.done).length;
              const pct = projectItems.length ? Math.round((done / projectItems.length) * 100) : 0;
              const accent = ACCENTS[project.accent];
              return (
                <article key={project.key} className={`card-elev border-t-2 ${accent.border} p-4 sm:p-5`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`text-lg font-semibold ${accent.text}`}>{project.title}</h3>
                        {"badge" in project && project.badge ? <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${accent.soft} ${accent.text}`}>{project.badge}</span> : null}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{project.category} · {project.status}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{done}/{projectItems.length}</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{project.description}</p>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className={`h-full ${accent.fill} transition-[width] duration-300`} style={{ width: `${pct}%` }} /></div>

                  <ol className="mt-4 space-y-2">
                    {projectItems.map((item, index) => (
                      <li key={item.id} draggable onDragStart={() => setDraggingId(item.id)} onDragEnd={() => setDraggingId(null)} onDragOver={(event) => event.preventDefault()} onDrop={() => { if (draggingId) void reorder(project.key, draggingId, item.id); }} className={`rounded-md border bg-surface-2 transition-colors ${draggingId === item.id ? "border-primary opacity-60" : "border-border"}`}>
                        <div className="flex items-start gap-2 p-3">
                          <span className="mt-0.5 cursor-grab text-muted-foreground" title="Arrastar para reordenar"><GripVertical className="h-4 w-4" /></span>
                          <button onClick={() => void toggle(item)} aria-label={item.done ? "Reabrir etapa" : "Concluir etapa"} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${item.done ? "border-success bg-success text-primary-foreground" : "border-border"}`}>{item.done ? <Check className="h-3 w-3" /> : null}</button>
                          <div className="min-w-0 flex-1">
                            {editingId === item.id ? (
                              <div className="flex gap-2"><input autoFocus value={editingText} onChange={(event) => setEditingText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void saveText(item); }} className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1 text-sm outline-none focus:border-primary" /><Button size="icon" variant="ghost" onClick={() => void saveText(item)} aria-label="Salvar etapa"><Save /></Button></div>
                            ) : <p className={`text-sm leading-5 ${item.done ? "text-muted-foreground line-through" : ""}`}><span className="mr-2 text-xs text-muted-foreground">{index + 1}.</span>{item.text}</p>}
                            {item.note && noteId !== item.id ? <p className="mt-2 border-l-2 border-border pl-2 text-xs leading-5 text-muted-foreground">{item.note}</p> : null}
                          </div>
                          <div className="flex shrink-0 items-center">
                            <Button size="icon" variant="ghost" onClick={() => void move(item, -1)} disabled={index === 0} aria-label="Mover etapa para cima"><ChevronUp /></Button>
                            <Button size="icon" variant="ghost" onClick={() => void move(item, 1)} disabled={index === projectItems.length - 1} aria-label="Mover etapa para baixo"><ChevronDown /></Button>
                            <Button size="icon" variant="ghost" onClick={() => { setEditingId(item.id); setEditingText(item.text); }} aria-label="Editar etapa"><Pencil /></Button>
                            <Button size="icon" variant="ghost" onClick={() => { setNoteId(noteId === item.id ? null : item.id); setNoteText(item.note); }} aria-label="Editar observação"><MessageSquareText /></Button>
                          </div>
                        </div>
                        {noteId === item.id ? <div className="flex gap-2 border-t border-border p-3"><textarea autoFocus value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Observação desta etapa" rows={2} className="min-w-0 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary" /><Button size="icon" onClick={() => void saveNote(item)} aria-label="Salvar observação"><Save /></Button></div> : null}
                      </li>
                    ))}
                  </ol>

                  {addingTo === project.key ? (
                    <div className="mt-3 flex gap-2"><input autoFocus value={newText} onChange={(event) => setNewText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void addItem(project.key); }} placeholder="Nova etapa" className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary" /><Button size="icon" onClick={() => void addItem(project.key)} aria-label="Salvar nova etapa"><Check /></Button><Button size="icon" variant="ghost" onClick={() => { setAddingTo(null); setNewText(""); }} aria-label="Cancelar"><X /></Button></div>
                  ) : <Button variant="ghost" size="sm" className="mt-3 text-muted-foreground" onClick={() => setAddingTo(project.key)}><Plus />Adicionar etapa</Button>}
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}