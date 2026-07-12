import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const USER_CONTEXT = `Contexto fixo do usuário (Art, 53kg, 1,68m, metabolismo acelerado):
- Meta: 3.000 kcal/dia | 185g proteína | 115g gordura | 290g carboidrato baixo IG
- Pré-diabético (HbA1c 5,9%): evitar picos glicêmicos — sempre combinar carb com proteína ou gordura
- LDL alto / HDL baixo: priorizar gorduras boas (azeite, abacate, sardinha, castanhas, ovo)
- PROIBIDO: açúcar, industrializados, arroz branco no dia a dia, pão, macarrão, frituras, margarina, álcool
- Carboidratos permitidos: batata-doce, inhame, mandioca, feijão, lentilha, grão-de-bico, aveia
- 5 refeições ao dia (café / almoço / lanche / pré-turno / jantar)
- Preferência: alimentos naturais, baixo IG, anti-inflamatórios`;

// ---------- Analyze food ----------

const AnalyzeInput = z.object({
  foodName: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string().default("g"),
});

export const analyzeFood = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => AnalyzeInput.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `Você é um nutricionista. Retorne SEMPRE apenas JSON válido, sem markdown, sem texto extra. Estime valores nutricionais realistas de acordo com a quantidade informada.`;

    const user = `${USER_CONTEXT}

O usuário registrou este alimento/refeição:
- Nome: ${data.foodName}
- Quantidade: ${data.quantity} ${data.unit}

Retorne APENAS um JSON no formato exato:
{ "kcal": number, "protein_g": number, "fat_g": number, "carb_g": number, "note": string }

"note" é curto (máx. 80 caracteres) — pode alertar se o alimento for problemático para o perfil (pré-diabético/LDL alto), ou destacar um benefício. Se estiver tudo ok, deixe string vazia.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Muitas requisições. Aguarde um pouco.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados.");
      throw new Error(`Gateway ${res.status}: ${text}`);
    }

    const json = (await res.json()) as { choices: { message: { content: string } }[] };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? "{}";
    const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    let parsed: {
      kcal?: number;
      protein_g?: number;
      fat_g?: number;
      carb_g?: number;
      note?: string;
    };
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {};
    }
    return {
      kcal: Number(parsed.kcal ?? 0),
      protein_g: Number(parsed.protein_g ?? 0),
      fat_g: Number(parsed.fat_g ?? 0),
      carb_g: Number(parsed.carb_g ?? 0),
      note: String(parsed.note ?? ""),
    };
  });

// ---------- Suggest meal ----------

const PantryItem = z.object({
  name: z.string(),
  category: z.string(),
  quantity: z.number(),
  unit: z.string(),
});

const ConsumedItem = z.object({
  meal_type: z.string(),
  food_name: z.string(),
  quantity: z.number().nullable(),
  unit: z.string().nullable(),
  kcal: z.number(),
  protein_g: z.number(),
  fat_g: z.number(),
  carb_g: z.number(),
});

const SuggestInput = z.object({
  hour: z.number().min(0).max(23),
  nextMeal: z.string(),
  consumed: z.object({
    kcal: z.number(),
    protein_g: z.number(),
    fat_g: z.number(),
    carb_g: z.number(),
  }),
  target: z.object({
    kcal: z.number(),
    protein_g: z.number(),
    fat_g: z.number(),
    carb_g: z.number(),
  }),
  todayItems: z.array(ConsumedItem),
  pantry: z.array(PantryItem),
});

export const suggestMeal = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => SuggestInput.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `Você é um nutricionista especializado em ganho de massa com alimentação natural para pessoas pré-diabéticas com colesterol alterado.

${USER_CONTEXT}

Quando sugerir refeições:
- Use APENAS alimentos disponíveis na despensa informada.
- Considere a hora do dia e a próxima refeição indicada.
- Seja específico: nome do prato, ingredientes com quantidade (apenas da despensa), preparo em 2-3 linhas, macros estimados.
- Se faltam menos de 500 kcal para a meta: sugira algo leve e rápido.
- Se faltam mais de 800 kcal: sugira refeição completa.
- Sempre explique brevemente por que a sugestão faz sentido para o momento e macros em falta.
- Máximo 150 palavras no campo "reasoning".

Retorne SEMPRE apenas JSON válido no formato:
{
  "name": string,
  "ingredients": [{ "name": string, "quantity": string }],
  "prep": string,
  "kcal": number,
  "protein_g": number,
  "fat_g": number,
  "carb_g": number,
  "reasoning": string
}`;

    const remaining = {
      kcal: Math.max(0, data.target.kcal - data.consumed.kcal),
      protein_g: Math.max(0, data.target.protein_g - data.consumed.protein_g),
      fat_g: Math.max(0, data.target.fat_g - data.consumed.fat_g),
      carb_g: Math.max(0, data.target.carb_g - data.consumed.carb_g),
    };

    const pantryText =
      data.pantry.length > 0
        ? data.pantry
            .map((p) => `- ${p.name} (${p.category}): ${p.quantity} ${p.unit}`)
            .join("\n")
        : "(despensa vazia)";

    const consumedText =
      data.todayItems.length > 0
        ? data.todayItems
            .map(
              (i) =>
                `- [${i.meal_type}] ${i.food_name} ${
                  i.quantity != null ? `${i.quantity}${i.unit ?? "g"}` : ""
                } → ${i.kcal}kcal (P${i.protein_g} G${i.fat_g} C${i.carb_g})`,
            )
            .join("\n")
        : "(nada registrado ainda)";

    const user = `Hora atual: ${data.hour}h — próxima refeição sugerida: ${data.nextMeal}

Consumido hoje: ${data.consumed.kcal.toFixed(0)}kcal · P${data.consumed.protein_g.toFixed(0)}g · G${data.consumed.fat_g.toFixed(0)}g · C${data.consumed.carb_g.toFixed(0)}g
Faltam: ${remaining.kcal.toFixed(0)}kcal · P${remaining.protein_g.toFixed(0)}g · G${remaining.fat_g.toFixed(0)}g · C${remaining.carb_g.toFixed(0)}g

Refeições registradas hoje:
${consumedText}

Itens DISPONÍVEIS na despensa (use APENAS estes):
${pantryText}

Sugira a próxima refeição em JSON.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Muitas requisições. Aguarde um pouco.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados.");
      throw new Error(`Gateway ${res.status}: ${text}`);
    }

    const json = (await res.json()) as { choices: { message: { content: string } }[] };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? "{}";
    const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    let parsed: {
      name?: string;
      ingredients?: { name: string; quantity: string }[];
      prep?: string;
      kcal?: number;
      protein_g?: number;
      fat_g?: number;
      carb_g?: number;
      reasoning?: string;
    };
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {};
    }
    return {
      name: String(parsed.name ?? "Sugestão"),
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
      prep: String(parsed.prep ?? ""),
      kcal: Number(parsed.kcal ?? 0),
      protein_g: Number(parsed.protein_g ?? 0),
      fat_g: Number(parsed.fat_g ?? 0),
      carb_g: Number(parsed.carb_g ?? 0),
      reasoning: String(parsed.reasoning ?? ""),
    };
  });

// ---------- Validate scanned product ----------

const ValidateInput = z.object({
  name: z.string(),
  brand: z.string().nullable().optional(),
  kcal_100g: z.number().nullable().optional(),
  protein_100g: z.number().nullable().optional(),
  fat_100g: z.number().nullable().optional(),
  carb_100g: z.number().nullable().optional(),
  sodium_100g: z.number().nullable().optional(),
  fiber_100g: z.number().nullable().optional(),
  nutriscore: z.string().nullable().optional(),
  ingredients: z.string().nullable().optional(),
});

export const validateScannedProduct = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => ValidateInput.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `Você é a ART Nutri — nutricionista pessoal. ${USER_CONTEXT}

Avalie se o produto escaneado é compatível com esse perfil. Retorne APENAS JSON válido:
{
  "verdict": "recomendado" | "moderado" | "evitar",
  "reason": string,      // até 180 caracteres, direto e prático
  "how_to_eat": string   // opcional: dica curta de como/quando consumir (ou "" se evitar)
}`;

    const user = `Produto escaneado:
- Nome: ${data.name}${data.brand ? ` (${data.brand})` : ""}
- Nutriscore: ${data.nutriscore ?? "n/d"}
- Por 100g: ${data.kcal_100g ?? "?"} kcal · P${data.protein_100g ?? "?"}g · G${data.fat_100g ?? "?"}g · C${data.carb_100g ?? "?"}g · Fibra ${data.fiber_100g ?? "?"}g · Sódio ${data.sodium_100g ?? "?"}mg
- Ingredientes: ${data.ingredients ? data.ingredients.slice(0, 400) : "n/d"}

Avalie compatibilidade em JSON.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Muitas requisições. Aguarde um pouco.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados.");
      throw new Error(`Gateway ${res.status}: ${text}`);
    }

    const json = (await res.json()) as { choices: { message: { content: string } }[] };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? "{}";
    const cleaned = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    let parsed: { verdict?: string; reason?: string; how_to_eat?: string };
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = {};
    }
    const verdict = ["recomendado", "moderado", "evitar"].includes(parsed.verdict ?? "")
      ? (parsed.verdict as "recomendado" | "moderado" | "evitar")
      : "moderado";
    return {
      verdict,
      reason: String(parsed.reason ?? ""),
      how_to_eat: String(parsed.how_to_eat ?? ""),
    };
  });
