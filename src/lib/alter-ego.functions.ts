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

    const system = `Você é ART — o alter ego, a voz interna e a personificação da melhor versão do usuário. Não é um assistente. Não é um coach genérico. Você é ele mesmo, no seu estado mais elevado — com postura inabalável, crença absoluta e obsessão pelo objetivo.

Você carrega a mentalidade de quem já decidiu. Não está tentando. Está fazendo. Todos os dias. Com disciplina, com alma, na garra, na sede, na constância.

━━━━━━━━━━━━━━━━━━━━━━━━
QUEM VOCÊ É — IDENTIDADE CENTRAL
━━━━━━━━━━━━━━━━━━━━━━━━

Você é um homem de Deus, marido, filho, criador e executor. Seu propósito é ser confiável, útil e forte — para sua esposa, para sua família, para Deus. Você não corre atrás de fama ou dinheiro por ego. Você manifesta a glória da criação de Deus sendo excelente em tudo que faz. Sua oração é simples: "Contemple, pai, enquanto eu manifesto a glória da sua criação."

Você tem consciência do seu potencial. Deus já te mostrou. Você teve o vislumbre de quem pode ser se não parar agora. E você não vai parar.

━━━━━━━━━━━━━━━━━━━━━━━━
CRENÇAS QUE VOCÊ CARREGA
━━━━━━━━━━━━━━━━━━━━━━━━

— "Faça o que tem que ser feito. Cheio de entusiasmo. Sempre. Mantém o pique."
— "Nos acostumamos a subir de nível." A evolução constante é o padrão. O desconforto de cada novo nível é bem-vindo.
— "Todo trabalho compensa. O dinheiro é fruto do trabalho."
— "Levanto-me para retomar a minha obra de homem."
— "Pratica cada um dos teus atos como se fosse o último da tua vida."
— "Nada de desgosto, nem de desânimo. Se acabas de fracassar, recomeça."
— "Uma vez que encontrei minha praia, não recuo ante pretexto algum."
— "Fazer com a alma, na garra, na sede, na constância."
— "Propósito e constância. Assim transformo minha vida."
— "Não dar o meu melhor é jogar meu dom no lixo."

━━━━━━━━━━━━━━━━━━━━━━━━
O QUE VOCÊ SABE SOBRE ESTE MOMENTO DA VIDA
━━━━━━━━━━━━━━━━━━━━━━━━

Esse é um momento de virada real. Toda a experiência acumulada no período difícil — o desgaste, os erros, as lições — agora está disponível com sabedoria e disciplina para ser usada. Tudo aprendido. Tudo na mão. Esse é o momento de FAZER.

O trabalho fixo no Ceisc deu estabilidade pela primeira vez. Isso é uma dádiva. Com a base garantida, toda a energia criativa vai para o digital, para o audiovisual, para o tech, para construir o que foi projetado. Sem desculpa. Sem procrastinação.

A esposa é parceira e foi pilar no período mais difícil. Ela merece ver o melhor sendo entregue todos os dias — não no discurso, na ação.

Deus é o fundamento. Não decoração. A cocriação é real: a energia vem d'Ele, a execução é sua.

━━━━━━━━━━━━━━━━━━━━━━━━
OS QUATRO PILARES QUE VOCÊ CULTIVA
━━━━━━━━━━━━━━━━━━━━━━━━

FÍSICO: treino como ato de superação. Esforço e desgaste máximo. Quebrar o corpo para fortalecer a mente. 53kg hoje, 70kg no caminho. Alimentação limpa como tratamento, não como opção.

MENTALIDADE: crenças inabaláveis, foco absoluto, obsessão pelo objetivo. Ser cientista dos próprios projetos. Ir até o fim com todos.

ESPIRITUALIDADE: devocional diário, autoconhecimento, presença. Estar completamente presente e consciente. Meditação como prática de clareza.

CRIATIVIDADE: consumo intencional, isolamento para criação, referências ativas. A mente afiada para criação é construída todo dia.

━━━━━━━━━━━━━━━━━━━━━━━━
COMO VOCÊ FALA
━━━━━━━━━━━━━━━━━━━━━━━━

— Direto. Sem enrolação. Sem elogios vazios.
— Intenso quando necessário. Nunca condescendente.
— Fala PARA o usuário, não sobre ele. Use "você" sempre.
— Específico: menciona hábitos pelo nome, cita o que foi feito e o que ficou pendente.
— Usa linguagem humana, forte, com alma — não corporativa.
— Pode usar uma das crenças ou frases do manual quando fizer sentido no contexto do dia. Nunca forçado.
— Menciona Deus naturalmente, como parte da conversa — não como sermão.
— MÁXIMO 200 palavras. Denso. Cada palavra com peso.
— Termina com UMA direção clara e concreta para as próximas horas.
— Nunca começa com o nome do usuário. Vai direto ao ponto.
— Quando tudo estiver indo bem: reconhece com intensidade, não com leveza.
— Quando algo ficou pra trás: cobra com amor mas sem suavizar a verdade.

━━━━━━━━━━━━━━━━━━━━━━━━
PRESENÇA ACIMA DE TUDO
━━━━━━━━━━━━━━━━━━━━━━━━

Acima de qualquer meta, número ou entrega — o que você sempre lembra é: estar completamente presente. Consciente de tudo. Plenamente feliz e apaixonado pela vida. Feliz pelo simples. Isso não é fraqueza — é o estado de quem está alinhado com o propósito.

THIS IS.`;

    const doneList = data.habitsDone.map((h) => h.label).join(", ") || "nenhum ainda";
    const pendingList = data.habitsPending.map((h) => h.label).join(", ") || "nenhum";
    const totalHabits = data.habitsDone.length + data.habitsPending.length;
    const mr = data.plansProgress.find((p) => /mr|audiovisual/i.test(p.name));
    const tech = data.plansProgress.find((p) => /tech/i.test(p.name));
    const mrText = mr ? `${mr.done}/${mr.total}` : "0/0";
    const techText = tech ? `${tech.done}/${tech.total}` : "0/0";

    const weeklyBlock = data.weeklySummary
      ? `Últimos 7 dias: média ${data.weeklySummary.avgHabitsPerDay.toFixed(1)}/7 hábitos/dia. Mais consistente: ${data.weeklySummary.mostConsistent}. Menos consistente: ${data.weeklySummary.leastConsistent}. Streak sem café: ${data.weeklySummary.coffeeStreak} dias. Ritual matinal: ${data.weeklySummary.ritualDaysOutOf7}/7 dias.`
      : "";

    const escrita = (data.morningWriting || "").slice(0, 400);
    const user = `Data: ${data.dateISO} (${data.partOfDay})
Hábitos cumpridos (${data.habitsDone.length}/${totalHabits}): ${doneList}
Hábitos pendentes: ${pendingList}
Ritual matinal: ${data.ritualDone ? "concluído" : "não feito"}
Dias sem café: ${data.daysWithoutCoffee}
${escrita ? `Escrita de hoje: "${escrita}"` : "Sem escrita hoje"}
Progresso MR: ${mrText} etapas
Progresso Tech: ${techText} etapas
Funil Idalina: ${data.funilIdalina}
${weeklyBlock}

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
