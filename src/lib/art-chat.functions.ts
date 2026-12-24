import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { ART_SYSTEM_PROMPT, ART_CHAT_ADDENDUM } from "./art-persona";
import { chatComplete } from "./ai-chat";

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
    morningWriting: z.string().default(""),
    projectsProgress: z.array(z.object({ name: z.string(), done: z.number(), total: z.number() })).default([]),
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
  const projects = c.projectsProgress?.length
    ? c.projectsProgress.map((project) => `${project.name}: ${project.done}/${project.total}`).join(" | ")
    : "nenhum registrado";
  return `\n\n━━━━━━━━━━━━━━━━\nCONTEXTO DO DIA (${c.dateISO ?? "-"} · ${c.partOfDay ?? "-"})\n━━━━━━━━━━━━━━━━\nHábitos feitos: ${done}\nHábitos pendentes: ${pend}\nRitual matinal: ${c.ritualDone ? "sim" : "não"}\nEscrita: ${(c.morningWriting || "—").slice(0, 300)}\nProjetos ativos: ${projects}\nTarefas de hoje: ${tasks}`;
}

export const chatWithArt = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }) => {
    const systemBase =
      ART_SYSTEM_PROMPT +
      ART_CHAT_ADDENDUM +
      buildContextBlock(data.context) +
      (data.extraSystem ? `\n\n${data.extraSystem}` : "");

    const messages: { role: "user" | "assistant"; content: string }[] = [...data.history];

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

    const raw = await chatComplete({ system: systemBase, messages, maxTokens: 1200 });


    // Extract SUGGEST_TASK marker
    let suggestedTask: { title: string; date: string } | null = null;
    const cleaned = raw.replace(/\[\[SUGGEST_TASK\|([^|\]]+)\|([^\]]+)\]\]/g, (_: string, title: string, date: string) => {
      suggestedTask = { title: String(title).trim(), date: String(date).trim() };
      return "";
    }).trim();

    return { message: cleaned, suggestedTask };
  });
