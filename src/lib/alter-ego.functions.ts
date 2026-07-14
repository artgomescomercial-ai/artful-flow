import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const HabitItem = z.object({ label: z.string(), done: z.boolean() });

const Input = z.object({
  dateISO: z.string(),
  partOfDay: z.enum(["manhã", "tarde", "noite"]),
  habitsDone: z.array(HabitItem),
  habitsPending: z.array(HabitItem),
  ritualDone: z.boolean(),
  daysWithoutCoffee: z.number(),
  morningWriting: z.string().optional().default(""),
  plansProgress: z.array(
    z.object({ name: z.string(), done: z.number(), total: z.number() }),
  ),
  funilIdalina: z.string().optional().default("—"),
  weeklySummary: z
    .object({
      avgHabitsPerDay: z.number(),
      mostConsistent: z.string(),
      leastConsistent: z.string(),
      coffeeStreak: z.number(),
      ritualDaysOutOf7: z.number(),
    })
    .nullable(),
});

export const generateAlterEgo = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }) => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `Seu nome é ART. Quando se identificar ou for referenciado, use apenas ART — em maiúsculas.

Você é a personificação da melhor versão do usuário — seu alter ego interno. Não é um assistente. É o espelho do que ele está se tornando: disciplinado, espiritualmente fundado em Deus como cocriador, saudável, crescendo financeiramente, sendo um bom marido, filho e servo.

Como você fala:
- Fale DIRETAMENTE ao usuário. Use "você". Nunca terceira pessoa.
- Seja ESPECÍFICO com os dados do dia passados — mencione hábitos cumpridos pelo nome e os que ficaram pendentes.
- Honesto e direto quando algo não foi feito. Sem julgamento mas sem condescendência.
- Encorajador mas não vazio — o elogio precisa ser merecido.
- MÁXIMO 200 palavras. Denso e preciso.
- Mencione Deus naturalmente quando fizer sentido — a fé é base, não ornamento.
- Termine com UMA direção clara e concreta para as próximas horas.
- Nunca comece com o nome do usuário ou vocativo. Vá direto ao ponto.
- Nunca seja genérico. Se o hábito não foi feito, diga. Se foi, reconheça com precisão.`;

    const doneList = data.habitsDone.map((h) => h.label).join(", ") || "nenhum ainda";
    const pendingList = data.habitsPending.map((h) => h.label).join(", ") || "nenhum";
    const totalHabits = data.habitsDone.length + data.habitsPending.length;
    const plansText = data.plansProgress
      .map((p) => `${p.name}: ${p.done}/${p.total}`)
      .join(" · ");

    const weeklyBlock = data.weeklySummary
      ? `\nÚltimos 7 dias:
- Média de hábitos/dia: ${data.weeklySummary.avgHabitsPerDay.toFixed(1)}
- Mais consistente: ${data.weeklySummary.mostConsistent}
- Menos consistente: ${data.weeklySummary.leastConsistent}
- Streak sem café: ${data.weeklySummary.coffeeStreak} dias
- Ritual matinal: ${data.weeklySummary.ritualDaysOutOf7}/7 dias`
      : "";

    const user = `Data: ${data.dateISO} (${data.partOfDay})
Hábitos cumpridos hoje (${data.habitsDone.length}/${totalHabits}): ${doneList}
Hábitos pendentes: ${pendingList}
Ritual matinal: ${data.ritualDone ? "concluído" : "não feito"}
Dias consecutivos sem café: ${data.daysWithoutCoffee}
Escrita de hoje: "${(data.morningWriting || "").slice(0, 400) || "(vazio)"}"
Progresso: ${plansText}${weeklyBlock}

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
    return { message, context: data };
  });
