import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { validateScannedProduct } from "@/lib/diet.functions";

export type ScannedProduct = {
  id?: string;
  barcode: string;
  name: string | null;
  brand: string | null;
  serving_g: number | null;
  kcal_100g: number | null;
  protein_100g: number | null;
  fat_100g: number | null;
  carb_100g: number | null;
  fiber_100g: number | null;
  sodium_100g: number | null;
  image_url: string | null;
  nutriscore: string | null;
  ingredients: string | null;
};

export type Verdict = {
  verdict: "recomendado" | "moderado" | "evitar";
  reason: string;
  how_to_eat: string;
};

type Props = {
  onClose: () => void;
  onLogMeal: (product: ScannedProduct, grams: number) => Promise<void>;
  onAddToPantry: (product: ScannedProduct) => Promise<void>;
};

type Phase = "scanning" | "loading" | "found" | "notfound" | "error";

const NUTRI_COLOR: Record<string, string> = {
  a: "#1D9E75",
  b: "#7BB142",
  c: "#e5c454",
  d: "#e88a3a",
  e: "#da3633",
};

const VERDICT_STYLE: Record<Verdict["verdict"], { color: string; icon: string; label: string }> = {
  recomendado: { color: "#1D9E75", icon: "✅", label: "Recomendado" },
  moderado: { color: "#e5c454", icon: "⚠️", label: "Com moderação" },
  evitar: { color: "#da3633", icon: "🚫", label: "Evitar" },
};

export function BarcodeScanner({ onClose, onLogMeal, onAddToPantry }: Props) {
  const [phase, setPhase] = useState<Phase>("scanning");
  const [product, setProduct] = useState<ScannedProduct | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [grams, setGrams] = useState("100");
  const [busy, setBusy] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void> } | null>(null);
  const validate = useServerFn(validateScannedProduct);

  useEffect(() => {
    let cancelled = false;
    let instance: { start: (...args: unknown[]) => Promise<void>; stop: () => Promise<void>; clear: () => void } | null = null;

    (async () => {
      try {
        const mod = await import("html5-qrcode");
        if (cancelled) return;
        const Html5Qrcode = mod.Html5Qrcode;
        instance = new Html5Qrcode("art-scanner-region", { verbose: false }) as unknown as typeof instance;
        scannerRef.current = instance as unknown as { stop: () => Promise<void> };
        await instance!.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 160 } },
          (decoded: string) => {
            void handleDetected(decoded);
          },
          () => {},
        );
      } catch (e) {
        if (!cancelled) {
          setErrorMsg(e instanceof Error ? e.message : "Câmera indisponível");
          setPhase("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      (async () => {
        try {
          if (instance) {
            await instance.stop();
            instance.clear();
          }
        } catch {}
      })();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function stopScanner() {
    try {
      if (scannerRef.current) await scannerRef.current.stop();
    } catch {}
  }

  async function handleDetected(barcode: string) {
    if (phase !== "scanning") return;
    setPhase("loading");
    await stopScanner();

    try {
      // 1) Cache lookup
      const { data: cached } = await supabase
        .from("scanned_products" as never)
        .select("*")
        .eq("barcode", barcode)
        .maybeSingle();

      let p: ScannedProduct | null = (cached as ScannedProduct | null) ?? null;

      // 2) Open Food Facts fallback
      if (!p) {
        const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`);
        const json = (await res.json()) as {
          status: number;
          product?: {
            product_name?: string;
            brands?: string;
            serving_quantity?: string | number;
            image_front_url?: string;
            nutriscore_grade?: string;
            ingredients_text?: string;
            nutriments?: Record<string, number | string>;
          };
        };
        if (json.status !== 1 || !json.product) {
          setPhase("notfound");
          return;
        }
        const n = json.product.nutriments ?? {};
        const num = (v: unknown) => (v == null || v === "" ? null : Number(v));
        p = {
          barcode,
          name: json.product.product_name ?? null,
          brand: json.product.brands ?? null,
          serving_g: num(json.product.serving_quantity),
          kcal_100g: num(n["energy-kcal_100g"]) ?? (num(n["energy_100g"]) ? Number(num(n["energy_100g"])) / 4.184 : null),
          protein_100g: num(n["proteins_100g"]),
          fat_100g: num(n["fat_100g"]),
          carb_100g: num(n["carbohydrates_100g"]),
          fiber_100g: num(n["fiber_100g"]),
          sodium_100g: num(n["sodium_100g"]) != null ? Number(num(n["sodium_100g"])) * 1000 : null,
          image_url: json.product.image_front_url ?? null,
          nutriscore: json.product.nutriscore_grade?.toLowerCase() ?? null,
          ingredients: json.product.ingredients_text ?? null,
        };
        // 3) Cache upsert
        const { data: inserted } = await supabase
          .from("scanned_products" as never)
          .upsert(
            {
              barcode: p.barcode,
              name: p.name,
              brand: p.brand,
              serving_g: p.serving_g,
              kcal_100g: p.kcal_100g,
              protein_100g: p.protein_100g,
              fat_100g: p.fat_100g,
              carb_100g: p.carb_100g,
              fiber_100g: p.fiber_100g,
              sodium_100g: p.sodium_100g,
              image_url: p.image_url,
              nutriscore: p.nutriscore,
              ingredients: p.ingredients,
              raw_data: json.product as unknown as Record<string, unknown>,
            } as never,
            { onConflict: "barcode" },
          )
          .select()
          .maybeSingle();
        if (inserted) p = inserted as ScannedProduct;
      }

      setProduct(p);
      if (p.serving_g) setGrams(String(p.serving_g));
      setPhase("found");

      // 4) AI validation
      try {
        const v = await validate({
          data: {
            name: p.name ?? "Produto",
            brand: p.brand,
            kcal_100g: p.kcal_100g,
            protein_100g: p.protein_100g,
            fat_100g: p.fat_100g,
            carb_100g: p.carb_100g,
            fiber_100g: p.fiber_100g,
            sodium_100g: p.sodium_100g,
            nutriscore: p.nutriscore,
            ingredients: p.ingredients,
          },
        });
        setVerdict(v);
      } catch {
        // silent — verdict optional
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Erro ao buscar produto");
      setPhase("error");
    }
  }

  async function handleLog() {
    if (!product) return;
    const g = Number(grams);
    if (!Number.isFinite(g) || g <= 0) return;
    setBusy(true);
    try {
      await onLogMeal(product, g);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function handlePantry() {
    if (!product) return;
    setBusy(true);
    try {
      await onAddToPantry(product);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-md overflow-hidden rounded-t-2xl border border-border bg-background sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="text-sm font-semibold">📷 Escanear código de barras</div>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-lg text-muted-foreground hover:text-foreground"
            aria-label="Fechar"
          >
            ×
          </button>
        </div>

        {/* Scanner region — always mounted so html5-qrcode can attach */}
        <div
          className={`relative bg-black ${phase === "scanning" ? "block" : "hidden"}`}
          style={{ aspectRatio: "4/3" }}
        >
          <div id="art-scanner-region" className="h-full w-full" />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-40 w-64 rounded-lg border-2 border-primary/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
          <div className="absolute bottom-2 left-0 right-0 text-center text-[11px] text-white/80">
            Alinhe o código de barras dentro da moldura
          </div>
        </div>

        {phase === "loading" && (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <span className="dot-pulse">●</span>
            <span className="dot-pulse" style={{ animationDelay: "0.15s" }}>●</span>
            <span className="dot-pulse" style={{ animationDelay: "0.3s" }}>●</span>
            <span className="ml-2">Buscando produto…</span>
          </div>
        )}

        {phase === "notfound" && (
          <div className="space-y-3 p-5 text-center">
            <div className="text-3xl">🤔</div>
            <div className="text-sm font-medium">Produto não encontrado</div>
            <p className="text-xs text-muted-foreground">
              Não achamos esse código no Open Food Facts. Registre manualmente.
            </p>
            <button
              onClick={onClose}
              className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground"
            >
              Fechar
            </button>
          </div>
        )}

        {phase === "error" && (
          <div className="space-y-3 p-5 text-center">
            <div className="text-3xl">⚠️</div>
            <div className="text-sm font-medium text-destructive">{errorMsg ?? "Erro no scanner"}</div>
            <p className="text-xs text-muted-foreground">
              Verifique a permissão da câmera nas configurações do navegador.
            </p>
            <button
              onClick={onClose}
              className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground"
            >
              Fechar
            </button>
          </div>
        )}

        {phase === "found" && product && (
          <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4">
            <div className="flex gap-3">
              {product.image_url ? (
                <img
                  src={product.image_url}
                  alt=""
                  className="h-20 w-20 rounded-md border border-border object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-md border border-border bg-surface-2 text-3xl">
                  📦
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold leading-tight">
                  {product.name ?? "Produto sem nome"}
                </div>
                {product.brand && (
                  <div className="mt-0.5 text-xs text-muted-foreground truncate">{product.brand}</div>
                )}
                {product.nutriscore && (
                  <div className="mt-2 inline-flex items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      Nutriscore
                    </span>
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded font-bold text-white"
                      style={{ background: NUTRI_COLOR[product.nutriscore] ?? "#666" }}
                    >
                      {product.nutriscore.toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 rounded-md border border-border bg-surface-2 p-2 text-center">
              <Nut label="kcal" v={product.kcal_100g} />
              <Nut label="P" v={product.protein_100g} suffix="g" />
              <Nut label="G" v={product.fat_100g} suffix="g" />
              <Nut label="C" v={product.carb_100g} suffix="g" />
            </div>
            <div className="text-[10px] text-muted-foreground text-center -mt-2">por 100g</div>

            {verdict ? (
              <div
                className="rounded-lg border p-3"
                style={{
                  background: `${VERDICT_STYLE[verdict.verdict].color}12`,
                  borderColor: `${VERDICT_STYLE[verdict.verdict].color}55`,
                }}
              >
                <div
                  className="text-xs font-semibold uppercase tracking-wide"
                  style={{ color: VERDICT_STYLE[verdict.verdict].color }}
                >
                  {VERDICT_STYLE[verdict.verdict].icon} ART Nutri: {VERDICT_STYLE[verdict.verdict].label}
                </div>
                {verdict.reason && (
                  <p className="mt-1.5 text-xs text-foreground/90">{verdict.reason}</p>
                )}
                {verdict.how_to_eat && (
                  <p className="mt-1 text-xs italic text-muted-foreground">💡 {verdict.how_to_eat}</p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="dot-pulse">●</span>
                <span>ART Nutri analisando…</span>
              </div>
            )}

            <div className="space-y-2 rounded-lg border border-border bg-surface-2 p-3">
              <label className="text-[10px] uppercase tracking-wide text-muted-foreground">
                Quantidade consumida (g)
              </label>
              <input
                value={grams}
                onChange={(e) => setGrams(e.target.value)}
                inputMode="decimal"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <button
                onClick={handleLog}
                disabled={busy}
                className="w-full rounded-md bg-primary py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {busy ? "…" : "Registrar refeição"}
              </button>
            </div>

            <button
              onClick={handlePantry}
              disabled={busy}
              className="w-full rounded-md border border-border bg-surface-2 py-2 text-xs text-foreground/90 hover:border-primary/60 disabled:opacity-50"
            >
              + Adicionar à despensa
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Nut({ label, v, suffix = "" }: { label: string; v: number | null; suffix?: string }) {
  return (
    <div>
      <div className="text-[9px] uppercase text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold">
        {v == null ? "—" : Math.round(v)}
        {v != null ? suffix : ""}
      </div>
    </div>
  );
}
