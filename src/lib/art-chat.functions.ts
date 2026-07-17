import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ART_SYSTEM_PROMPT, ART_CHAT_ADDENDUM } from "./art-persona";

const Msg = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

const Ctx = z
  .object({
    dateISO: z.string(),
    partOfDay: z.string(),
    habitsDone: z.array(z.string()).default([]),
    habitsPending: z.array(z.string()).default([]),
    ritualDone: z.boolean().default(false),
    daysWithoutCoffee: z.number().default(0),
    morningWriting: z.string().default(""),
    mrProgress: z.string().default("0/0"),
    techProgress: z.string().default("0/0"),
    funilIdalina: z.string().default("—"),
    todayTasks: z.array(z.string()).default([]),
  })
  .partial()
  .optional();

const Input = z.object({
  history: z.array(Msg).default([]),
  userMessage: z.string().optional(),
  context: Ctx,
  opening: z.boolean().optional().default(false),
  extraSystem: z.string().optional(),
});

function buildContextBlock(c: z.infer<typeof Ctx>) {
  if (!c) return "";
  const done = c.habitsDone?.length ? c.habitsDone.join(", ") : "nenhum";
  const pend = c.habitsPending?.length ? c.habitsPending.join(", ") : "nenhum";
  const tasks = c.todayTasks?.length ? c.todayTasks.join(" | ") : "nenhuma registrada";
  return `\n\n━━━━━━━━━━━━━━━━\nCONTEXTO DO DIA (${c.dateISO ?? "-"} · ${c.partOfDay ?? "-"})\n━━━━━━━━━━━━━━━━\nHábitos feitos: ${done}\nHábitos pendentes: ${pend}\nRitual matinal: ${c.ritualDone ? "sim" : "não"}\nDias sem café: ${c.daysWithoutCoffee ?? 0}\nEscrita: ${(c.morningWriting || "—").slice(0, 300)}\nProgresso MR: ${c.mrProgress}\nProgresso Tech: ${c.techProgress}\nFunil Idalina: ${c.funilIdalina}\nTarefas de hoje: ${tasks}`;
}

export const chatWithArt = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const systemBase =
      ART_SYSTEM_PROMPT +
      ART_CHAT_ADDENDUM +
      buildContextBlock(data.context) +
      (data.extraSystem ? `\n\n${data.extraSystem}` : "");

    const messages: { role: string; content: string }[] = [
      { role: "system", content: systemBase },
      ...data.history,
    ];

    if (data.opening && !data.userMessage) {
      messages.push({
        role: "user",
        content:
          "Abra a conversa comigo agora. Uma linha ou duas, no seu tom, referenciando meu momento atual pelo contexto. Curto e direto. Sem cumprimento formal.",
      });
    } else if (data.userMessage) {
      messages.push({ role: "user", content: data.userMessage });
    } else {
      throw new Error("Mensagem vazia.");
    }

    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
      body: JSON.stringify({
        model: "google/gemini-3.5-flash",
        messages,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Muitas requisições. Tente novamente em alguns segundos.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados. Adicione créditos no workspace.");
      throw new Error(`Gateway error ${res.status}: ${text}`);
    }

    const json = (await res.json()) as { choices: { message: { content: string } }[] };
    const raw = json.choices?.[0]?.message?.content?.trim() ?? "";

    // Extract SUGGEST_TASK marker
    let suggestedTask: { title: string; date: string } | null = null;
    const cleaned = raw.replace(/\[\[SUGGEST_TASK\|([^|\]]+)\|([^\]]+)\]\]/g, (_, title, date) => {
      suggestedTask = { title: String(title).trim(), date: String(date).trim() };
      return "";
    }).trim();

    return { message: cleaned, suggestedTask };
  });
