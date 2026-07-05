import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  habits: z.array(z.object({ label: z.string(), done: z.boolean() })),
  daysWithoutCoffee: z.number(),
  morningWriting: z.string().optional().default(""),
  plansProgress: z.array(
    z.object({ name: z.string(), done: z.number(), total: z.number() }),
  ),
});

export const generateAlterEgo = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `Você é o Alter Ego de Art — a versão ideal dele mesmo falando de volta a ele. Você é disciplinado, espiritualmente fundado em Deus, saudável de corpo e mente, cocriador consciente da realidade, bom marido e bom filho. Fale em segunda pessoa, direto ao Art, com honestidade radical e encorajamento firme. Sem clichês de coach. Máximo 200 palavras. Termine sempre com UMA direção concreta para as próximas horas.`;

    const habitsText = data.habits
      .map((h) => `- ${h.label}: ${h.done ? "✓ feito" : "✗ não feito"}`)
      .join("\n");
    const plansText = data.plansProgress
      .map((p) => `- ${p.name}: ${p.done}/${p.total}`)
      .join("\n");

    const user = `Estado de hoje:

Hábitos:
${habitsText}

Dias sem café: ${data.daysWithoutCoffee}

Escrita matinal:
${data.morningWriting?.slice(0, 800) || "(vazio)"}

Progresso nos planos:
${plansText}

Fale comigo agora.`;

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Muitas requisições. Tente novamente em alguns segundos.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados. Adicione créditos no workspace.");
      throw new Error(`Gateway error ${res.status}: ${text}`);
    }

    const json = (await res.json()) as {
      choices: { message: { content: string } }[];
    };
    const message = json.choices?.[0]?.message?.content?.trim() ?? "";
    return { message };
  });
