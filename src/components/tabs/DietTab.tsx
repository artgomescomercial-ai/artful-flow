import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { todayISO } from "@/lib/date-utils";
import { analyzeFood, suggestMeal } from "@/lib/diet.functions";
import { BarcodeScanner, type ScannedProduct } from "@/components/BarcodeScanner";


// ---------- Constants ----------

const TARGET = { kcal: 3000, protein_g: 185, fat_g: 115, carb_g: 290 };

type MealType = "cafe" | "almoco" | "lanche" | "pre_turno" | "jantar";

const MEALS: { key: MealType; label: string; icon: string; hour: number }[] = [
  { key: "cafe", label: "Café", icon: "🌅", hour: 7 },
  { key: "almoco", label: "Almoço", icon: "🍽️", hour: 12 },
  { key: "lanche", label: "Lanche", icon: "🥜", hour: 16 },
  { key: "pre_turno", label: "Pré-turno", icon: "⚡", hour: 18 },
  { key: "jantar", label: "Jantar", icon: "🌙", hour: 21 },
];

type Category = "proteina" | "carbo" | "gordura" | "vegetal" | "ovo_lat";
const CATEGORIES: { key: Category; label: string; icon: string; color: string }[] = [
  { key: "proteina", label: "Proteínas", icon: "🥩", color: "#3266ad" },
  { key: "carbo", label: "Carboidratos", icon: "🍠", color: "#1D9E75" },
  { key: "gordura", label: "Gorduras boas", icon: "🫒", color: "#d97757" },
  { key: "vegetal", label: "Vegetais/Frutas", icon: "🥦", color: "#7F77DD" },
  { key: "ovo_lat", label: "Ovos e laticínios", icon: "🥚", color: "#e5c454" },
];

type FoodLog = {
  id: string;
  date: string;
  meal_type: MealType;
  food_name: string;
  quantity: number | null;
  unit: string | null;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carb_g: number;
  note: string | null;
  logged_at: string;
};

type Pantry = {
  id: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  available: boolean;
  low_threshold: number | null;
};

type Suggestion = {
  name: string;
  ingredients: { name: string; quantity: string }[];
  prep: string;
  kcal: number;
  protein_g: number;
  fat_g: number;
  carb_g: number;
  reasoning: string;
};

function nextMealFor(hour: number) {
  for (const m of MEALS) if (hour <= m.hour) return m;
  return MEALS[MEALS.length - 1];
}

// ---------- Component ----------

export function DietTab() {
  const [sub, setSub] = useState<"hoje" | "despensa">("hoje");

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">🥗 Dieta</h1>
      </div>
      <div className="flex gap-1 rounded-lg border border-border bg-surface-2 p-1">
        {(["hoje", "despensa"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setSub(k)}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              sub === k
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {k === "hoje" ? "Hoje" : "Despensa"}
          </button>
        ))}
      </div>

      {sub === "hoje" ? <TodayDiet /> : <PantryView />}
    </div>
  );
}

// ---------- HOJE ----------

function TodayDiet() {
  const date = todayISO();
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [pantry, setPantry] = useState<Pantry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [now, setNow] = useState(new Date());
  const analyze = useServerFn(analyzeFood);
  const suggest = useServerFn(suggestMeal);


  useEffect(() => {
    void load();
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);

  async function load() {
    setLoading(true);
    const [logsRes, pantryRes] = await Promise.all([
      supabase.from("food_log").select("*").eq("date", date).order("logged_at"),
      supabase.from("pantry").select("*").eq("available", true).gt("quantity", 0),
    ]);
    setLogs((logsRes.data ?? []) as FoodLog[]);
    setPantry((pantryRes.data ?? []) as Pantry[]);
    setLoading(false);
  }

  const totals = useMemo(() => {
    return logs.reduce(
      (acc, l) => ({
        kcal: acc.kcal + Number(l.kcal),
        protein_g: acc.protein_g + Number(l.protein_g),
        fat_g: acc.fat_g + Number(l.fat_g),
        carb_g: acc.carb_g + Number(l.carb_g),
      }),
      { kcal: 0, protein_g: 0, fat_g: 0, carb_g: 0 },
    );
  }, [logs]);

  const currentMeal = nextMealFor(now.getHours());

  async function handleAdd(input: {
    food_name: string;
    quantity: number;
    unit: string;
    meal_type: MealType;
  }) {
    const macros = await analyze({
      data: { foodName: input.food_name, quantity: input.quantity, unit: input.unit },
    });
    const { data } = await supabase
      .from("food_log")
      .insert({
        date,
        meal_type: input.meal_type,
        food_name: input.food_name,
        quantity: input.quantity,
        unit: input.unit,
        kcal: macros.kcal,
        protein_g: macros.protein_g,
        fat_g: macros.fat_g,
        carb_g: macros.carb_g,
        note: macros.note || null,
      })
      .select()
      .single();
    if (data) setLogs((l) => [...l, data as FoodLog]);
    setShowAdd(false);
    // Auto refresh suggestion
    setSuggestion(null);
  }

  async function removeLog(id: string) {
    await supabase.from("food_log").delete().eq("id", id);
    setLogs((l) => l.filter((x) => x.id !== id));
    setSuggestion(null);
  }

  function inferCategory(p: ScannedProduct): Category {
    const prot = Number(p.protein_100g ?? 0);
    const fat = Number(p.fat_100g ?? 0);
    const carb = Number(p.carb_100g ?? 0);
    if (prot >= 12 && prot >= fat) return "proteina";
    if (fat >= 20 && prot < 10) return "gordura";
    if (carb >= 20 && carb > prot && carb > fat) return "carbo";
    return "vegetal";
  }

  async function handleScanLog(p: ScannedProduct, grams: number) {
    const factor = grams / 100;
    const kcal = Number(p.kcal_100g ?? 0) * factor;
    const protein_g = Number(p.protein_100g ?? 0) * factor;
    const fat_g = Number(p.fat_100g ?? 0) * factor;
    const carb_g = Number(p.carb_100g ?? 0) * factor;
    const foodName = [p.name, p.brand].filter(Boolean).join(" • ") || "Produto escaneado";
    const { data } = await supabase
      .from("food_log")
      .insert({
        date,
        meal_type: currentMeal.key,
        food_name: foodName,
        quantity: grams,
        unit: "g",
        kcal,
        protein_g,
        fat_g,
        carb_g,
        note: p.nutriscore ? `Nutriscore ${p.nutriscore.toUpperCase()}` : null,
      })
      .select()
      .single();
    if (data) setLogs((l) => [...l, data as FoodLog]);
    setSuggestion(null);
  }

  async function handleScanPantry(p: ScannedProduct) {
    const name = [p.name, p.brand].filter(Boolean).join(" • ") || "Produto escaneado";
    const { data } = await supabase
      .from("pantry")
      .insert({
        name,
        category: inferCategory(p),
        quantity: 1,
        unit: "un",
        available: true,
      })
      .select()
      .single();
    // no local state to update in TodayDiet's pantry list beyond reload
    if (data) setPantry((xs) => [...xs, data as Pantry]);
  }


  async function requestSuggestion() {
    setSuggesting(true);
    setSuggestError(null);
    try {
      const s = await suggest({
        data: {
          hour: now.getHours(),
          nextMeal: currentMeal.label,
          consumed: totals,
          target: TARGET,
          todayItems: logs.map((l) => ({
            meal_type: l.meal_type,
            food_name: l.food_name,
            quantity: l.quantity,
            unit: l.unit,
            kcal: Number(l.kcal),
            protein_g: Number(l.protein_g),
            fat_g: Number(l.fat_g),
            carb_g: Number(l.carb_g),
          })),
          pantry: pantry.map((p) => ({
            name: p.name,
            category: p.category,
            quantity: Number(p.quantity),
            unit: p.unit,
          })),
        },
      });
      setSuggestion(s);
    } catch (e) {
      setSuggestError(e instanceof Error ? e.message : "Erro ao gerar sugestão");
    } finally {
      setSuggesting(false);
    }
  }

  if (loading) return <div className="py-16 text-center text-muted-foreground">Carregando…</div>;

  const pct = Math.min(100, (totals.kcal / TARGET.kcal) * 100);
  const remaining = Math.max(0, TARGET.kcal - totals.kcal);

  const barColor =
    pct >= 100 ? "#3266ad" : pct >= 80 ? "#1D9E75" : pct >= 50 ? "#e5c454" : "#da3633";

  return (
    <div className="space-y-5">
      {/* Progress hero */}
      <section className="card-elev p-5 space-y-4">
        <div className="flex items-baseline justify-between">
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Meta calórica
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold">{Math.round(totals.kcal)}</span>
              <span className="text-sm text-muted-foreground">/ {TARGET.kcal} kcal</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground">Faltam</div>
            <div className="text-lg font-semibold" style={{ color: barColor }}>
              {Math.round(remaining)}
            </div>
          </div>
        </div>
        <div className="h-3 w-full overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${pct}%`, background: barColor }}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <MacroCard
            label="Proteína"
            value={totals.protein_g}
            target={TARGET.protein_g}
            color="#3266ad"
          />
          <MacroCard
            label="Gordura"
            value={totals.fat_g}
            target={TARGET.fat_g}
            color="#d97757"
          />
          <MacroCard
            label="Carbo"
            value={totals.carb_g}
            target={TARGET.carb_g}
            color="#1D9E75"
          />
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {now.getHours().toString().padStart(2, "0")}:
            {now.getMinutes().toString().padStart(2, "0")} — momento de {currentMeal.icon}{" "}
            {currentMeal.label}
          </span>
        </div>
      </section>

      {/* Add + list */}
      <section className="card-elev p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Refeições de hoje</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowScanner(true)}
              className="rounded-md border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-foreground/90 hover:border-primary/60"
              title="Escanear código de barras"
            >
              📷 Escanear
            </button>
            <button
              onClick={() => setShowAdd((s) => !s)}
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
            >
              {showAdd ? "Fechar" : "+ Registrar"}
            </button>
          </div>
        </div>

        {showAdd && <AddFoodForm defaultMeal={currentMeal.key} onSubmit={handleAdd} />}
        {showScanner && (
          <BarcodeScanner
            onClose={() => setShowScanner(false)}
            onLogMeal={handleScanLog}
            onAddToPantry={handleScanPantry}
          />
        )}


        {logs.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhuma refeição registrada ainda.
          </p>
        ) : (
          <ul className="space-y-2">
            {MEALS.map((m) => {
              const items = logs.filter((l) => l.meal_type === m.key);
              if (items.length === 0) return null;
              return (
                <li key={m.key}>
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                    {m.icon} {m.label}
                  </div>
                  <ul className="space-y-1.5">
                    {items.map((l) => (
                      <li
                        key={l.id}
                        className="group flex items-start gap-2 rounded-md border border-border bg-surface-2 p-2.5"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{l.food_name}</div>
                          <div className="mt-0.5 text-[11px] text-muted-foreground">
                            {l.quantity ? `${l.quantity}${l.unit ?? "g"} · ` : ""}
                            {Math.round(Number(l.kcal))} kcal · P{Math.round(Number(l.protein_g))}g · G
                            {Math.round(Number(l.fat_g))}g · C{Math.round(Number(l.carb_g))}g
                          </div>
                          {l.note && (
                            <div className="mt-1 text-[11px] italic text-purple">{l.note}</div>
                          )}
                        </div>
                        <button
                          onClick={() => removeLog(l.id)}
                          className="opacity-0 group-hover:opacity-100 text-xs text-muted-foreground hover:text-destructive"
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Suggestion */}
      <section
        className="rounded-xl border p-5 space-y-3"
        style={{
          background: "linear-gradient(160deg, #0e1628 0%, #141d35 100%)",
          borderColor: "color-mix(in oklab, #7F77DD 40%, transparent)",
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">✨ Sugestão inteligente</h2>
            <p className="text-[11px] text-muted-foreground">
              Baseada nos seus macros e no que tem na despensa
            </p>
          </div>
          <button
            onClick={requestSuggestion}
            disabled={suggesting || pantry.length === 0}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {suggesting ? "…" : suggestion ? "Nova sugestão" : "Sugerir refeição"}
          </button>
        </div>

        {pantry.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Adicione itens na aba <b>Despensa</b> para receber sugestões.
          </p>
        )}

        {suggestError && (
          <p className="text-xs text-destructive">{suggestError}</p>
        )}

        {suggesting && !suggestion && (
          <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
            <span className="dot-pulse">●</span>
            <span className="dot-pulse" style={{ animationDelay: "0.15s" }}>
              ●
            </span>
            <span className="dot-pulse" style={{ animationDelay: "0.3s" }}>
              ●
            </span>
            <span className="ml-2">Pensando na melhor refeição…</span>
          </div>
        )}

        {suggestion && (
          <div className="space-y-3 rounded-lg border border-border/60 bg-background/40 p-4">
            <div>
              <div className="text-base font-semibold">{suggestion.name}</div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                ~{Math.round(suggestion.kcal)} kcal · P{Math.round(suggestion.protein_g)}g · G
                {Math.round(suggestion.fat_g)}g · C{Math.round(suggestion.carb_g)}g
              </div>
            </div>
            {suggestion.ingredients.length > 0 && (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Ingredientes
                </div>
                <ul className="mt-1 space-y-0.5 text-sm">
                  {suggestion.ingredients.map((i, idx) => (
                    <li key={idx} className="text-foreground/90">
                      • {i.name} — {i.quantity}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {suggestion.prep && (
              <div>
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  Preparo
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/90">
                  {suggestion.prep}
                </p>
              </div>
            )}
            {suggestion.reasoning && (
              <p className="border-l-2 border-purple/50 pl-3 text-xs italic text-muted-foreground">
                {suggestion.reasoning}
              </p>
            )}
            <button
              onClick={() =>
                void handleAdd({
                  food_name: suggestion.name,
                  quantity: 1,
                  unit: "porção",
                  meal_type: currentMeal.key,
                })
              }
              className="w-full rounded-md border border-primary/50 bg-primary/10 py-2 text-xs font-medium text-primary hover:bg-primary/20"
            >
              Registrei essa refeição
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function MacroCard({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const pct = Math.min(100, (value / target) * 100);
  return (
    <div className="rounded-md border border-border bg-surface-2 p-2.5">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
        <span className="text-[10px] text-muted-foreground">{target}g</span>
      </div>
      <div className="mt-1 text-lg font-semibold" style={{ color }}>
        {Math.round(value)}
        <span className="text-xs font-normal text-muted-foreground">g</span>
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-background">
        <div className="h-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function AddFoodForm({
  defaultMeal,
  onSubmit,
}: {
  defaultMeal: MealType;
  onSubmit: (v: {
    food_name: string;
    quantity: number;
    unit: string;
    meal_type: MealType;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("100");
  const [unit, setUnit] = useState("g");
  const [meal, setMeal] = useState<MealType>(defaultMeal);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    if (!name.trim()) return;
    const n = Number(qty);
    if (!Number.isFinite(n) || n <= 0) return;
    setBusy(true);
    setErr(null);
    try {
      await onSubmit({ food_name: name.trim(), quantity: n, unit, meal_type: meal });
      setName("");
      setQty("100");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Erro ao analisar alimento");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-2 p-3">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Ex: 2 ovos mexidos com azeite"
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      <div className="grid grid-cols-3 gap-2">
        <input
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          inputMode="decimal"
          placeholder="qtd"
          className="rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-primary"
        />
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-primary"
        >
          <option value="g">gramas</option>
          <option value="ml">ml</option>
          <option value="un">unidades</option>
          <option value="porção">porção</option>
        </select>
        <select
          value={meal}
          onChange={(e) => setMeal(e.target.value as MealType)}
          className="rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-primary"
        >
          {MEALS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.icon} {m.label}
            </option>
          ))}
        </select>
      </div>
      {err && <p className="text-xs text-destructive">{err}</p>}
      <button
        onClick={() => void submit()}
        disabled={busy}
        className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {busy ? "Analisando com IA…" : "Registrar"}
      </button>
    </div>
  );
}

// ---------- DESPENSA ----------

function PantryView() {
  const [items, setItems] = useState<Pantry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState<Category | "all">("all");

  useEffect(() => { void load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase.from("pantry").select("*").order("name");
    setItems((data ?? []) as Pantry[]);
    setLoading(false);
  }

  async function updateItem(id: string, patch: Partial<Pantry>) {
    await supabase.from("pantry").update(patch).eq("id", id);
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  async function removeItem(id: string) {
    await supabase.from("pantry").delete().eq("id", id);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }
  async function addItem(v: {
    name: string;
    category: Category;
    quantity: number;
    unit: string;
    low_threshold: number | null;
  }) {
    const { data } = await supabase
      .from("pantry")
      .insert({ ...v, available: true })
      .select()
      .single();
    if (data) setItems((xs) => [...xs, data as Pantry]);
    setShowAdd(false);
  }

  const available = items.filter((i) => i.available && Number(i.quantity) > 0);
  const proteins = available.filter((i) => i.category === "proteina" || i.category === "ovo_lat");
  const proteinWarn = proteins.length < 3;

  const shown =
    filter === "all" ? items : items.filter((i) => i.category === filter);

  if (loading) return <div className="py-16 text-center text-muted-foreground">Carregando…</div>;

  return (
    <div className="space-y-4">
      {/* Overview */}
      <section className="card-elev p-4">
        <div className="grid grid-cols-5 gap-2">
          {CATEGORIES.map((c) => {
            const count = available.filter((i) => i.category === c.key).length;
            return (
              <div key={c.key} className="rounded-md border border-border bg-surface-2 p-2 text-center">
                <div className="text-base">{c.icon}</div>
                <div className="mt-0.5 text-lg font-semibold" style={{ color: c.color }}>
                  {count}
                </div>
                <div className="text-[9px] uppercase tracking-wide text-muted-foreground">
                  {c.label.split(" ")[0]}
                </div>
              </div>
            );
          })}
        </div>
        {proteinWarn && (
          <div className="mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            ⚠️ Menos de 3 fontes de proteína disponíveis. Reponha a despensa.
          </div>
        )}
      </section>

      {/* Filter + add */}
      <div className="flex items-center gap-2 overflow-x-auto">
        <button
          onClick={() => setFilter("all")}
          className={`whitespace-nowrap rounded-full px-3 py-1 text-xs ${
            filter === "all"
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-surface-2 text-muted-foreground"
          }`}
        >
          Todos
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            onClick={() => setFilter(c.key)}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs ${
              filter === c.key
                ? "text-white"
                : "border border-border bg-surface-2 text-muted-foreground"
            }`}
            style={filter === c.key ? { background: c.color } : {}}
          >
            {c.icon} {c.label}
          </button>
        ))}
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="ml-auto whitespace-nowrap rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
        >
          {showAdd ? "Fechar" : "+ Item"}
        </button>
      </div>

      {showAdd && <AddPantryForm onSubmit={addItem} />}

      {/* List */}
      <ul className="space-y-2">
        {shown.map((it) => (
          <PantryRow
            key={it.id}
            item={it}
            onUpdate={(patch) => updateItem(it.id, patch)}
            onRemove={() => removeItem(it.id)}
          />
        ))}
        {shown.length === 0 && (
          <li className="py-6 text-center text-sm text-muted-foreground">
            Nenhum item nesta categoria.
          </li>
        )}
      </ul>
    </div>
  );
}

function PantryRow({
  item,
  onUpdate,
  onRemove,
}: {
  item: Pantry;
  onUpdate: (p: Partial<Pantry>) => Promise<void>;
  onRemove: () => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [qty, setQty] = useState(String(item.quantity));
  const cat = CATEGORIES.find((c) => c.key === item.category);
  const low =
    item.low_threshold != null && Number(item.quantity) <= Number(item.low_threshold);
  const zero = Number(item.quantity) <= 0 || !item.available;

  async function save() {
    const n = Number(qty);
    if (!Number.isFinite(n) || n < 0) return;
    await onUpdate({ quantity: n, available: n > 0 });
    setEditing(false);
  }

  return (
    <li
      className={`flex items-center gap-3 rounded-lg border p-3 ${
        zero ? "opacity-50 border-border bg-surface-2" : "border-border bg-surface"
      }`}
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-md text-lg"
        style={{ background: `${cat?.color ?? "#666"}25` }}
      >
        {cat?.icon}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">{item.name}</span>
          {low && !zero && (
            <span className="rounded-full bg-destructive/20 px-2 py-0.5 text-[10px] text-destructive">
              acabando
            </span>
          )}
          {zero && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
              zerado
            </span>
          )}
        </div>
        {editing ? (
          <div className="mt-1 flex items-center gap-1">
            <input
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              inputMode="decimal"
              autoFocus
              className="w-20 rounded border border-border bg-background px-2 py-0.5 text-xs outline-none focus:border-primary"
            />
            <span className="text-xs text-muted-foreground">{item.unit}</span>
            <button
              onClick={() => void save()}
              className="ml-1 rounded bg-primary px-2 py-0.5 text-[10px] text-primary-foreground"
            >
              ok
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setQty(String(item.quantity));
              }}
              className="text-[10px] text-muted-foreground"
            >
              cancelar
            </button>
          </div>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="mt-0.5 text-left text-xs text-muted-foreground hover:text-foreground"
          >
            {item.quantity} {item.unit}
          </button>
        )}
      </div>
      <div className="flex flex-col gap-1">
        {!zero && (
          <button
            onClick={() => void onUpdate({ quantity: 0, available: false })}
            className="rounded border border-border px-2 py-0.5 text-[10px] text-muted-foreground hover:border-destructive hover:text-destructive"
          >
            zerou
          </button>
        )}
        {zero && (
          <button
            onClick={() => {
              const n = Number(item.low_threshold ?? 1);
              void onUpdate({ quantity: n > 0 ? n : 1, available: true });
            }}
            className="rounded border border-success/40 bg-success/10 px-2 py-0.5 text-[10px] text-success"
          >
            repor
          </button>
        )}
        <button
          onClick={() => void onRemove()}
          className="rounded px-2 py-0.5 text-[10px] text-muted-foreground hover:text-destructive"
        >
          remover
        </button>
      </div>
    </li>
  );
}

function AddPantryForm({
  onSubmit,
}: {
  onSubmit: (v: {
    name: string;
    category: Category;
    quantity: number;
    unit: string;
    low_threshold: number | null;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("proteina");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("un");
  const [low, setLow] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    const n = Number(quantity);
    if (!Number.isFinite(n) || n <= 0) return;
    setBusy(true);
    await onSubmit({
      name: name.trim(),
      category,
      quantity: n,
      unit,
      low_threshold: low.trim() ? Number(low) : null,
    });
    setBusy(false);
    setName("");
    setQuantity("1");
    setLow("");
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-surface-2 p-3">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nome do item"
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      <div className="grid grid-cols-2 gap-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
          className="rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-primary"
        >
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.icon} {c.label}
            </option>
          ))}
        </select>
        <div className="flex gap-1">
          <input
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            inputMode="decimal"
            placeholder="qtd"
            className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-primary"
          />
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            className="rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-primary"
          >
            <option value="un">un</option>
            <option value="g">g</option>
            <option value="kg">kg</option>
            <option value="ml">ml</option>
            <option value="lata">lata</option>
            <option value="maço">maço</option>
          </select>
        </div>
      </div>
      <input
        value={low}
        onChange={(e) => setLow(e.target.value)}
        inputMode="decimal"
        placeholder="Aviso quando abaixo de (opcional)"
        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
      />
      <button
        onClick={() => void submit()}
        disabled={busy}
        className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {busy ? "Salvando…" : "Adicionar à despensa"}
      </button>
    </div>
  );
}
