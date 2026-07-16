import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const PendingTask = z.object({
  text: z.string(),
  rollover_count: z.number().default(0),
  original_date: z.string().nullable().optional(),
});

const Input = z.object({
  dateISO: z.string(),
  diaDaSemana: z.string(),
  horaAtual: z.string(),
  habitosMarcados: z.array(z.string()),
  tarefasPendentes: z.array(PendingTask),
  etapaIdalina: z.string().optional().default("—"),
  mrDone: z.number().default(0),
  mrTotal: z.number().default(0),
  techDone: z.number().default(0),
  techTotal: z.number().default(0),
  ultimaMensagemART: z.string().optional().default(""),
});

const SuggestionSchema = z.object({
  saudacao: z.string(),
  foco_do_dia: z.string(),
  tarefas: z.array(
    z.object({
      texto: z.string(),
      prioridade: z.enum(["alta", "media", "baixa"]).default("media"),
      categoria: z.enum(["mr", "tech", "habito", "cliente", "pessoal", "financeiro"]).default("pessoal"),
      estimativa: z.union([z.string(), z.number()]).transform((v) => Number(String(v).replace(/[^0-9]/g, "")) || 30),
    }),
  ),
});

export type ArtSuggestion = z.infer<typeof SuggestionSchema>;

export const suggestTasks = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data }): Promise<ArtSuggestion> => {
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("Missing LOVABLE_API_KEY");

    const system = `Você é ART — o alter ego e guia interno do usuário. Sua função aqui é específica: montar uma lista de tarefas concretas e priorizadas para o dia de hoje, baseada em tudo que você sabe sobre a vida, os projetos e o momento do usuário.

Contexto permanente:
- Trabalho fixo: Ceisc, operador audiovisual, 18:30–22:30 seg-sex e sáb manhã
- Terça-feira: ajuda os pais na lanchonete (manhã ocupada)
- Projeto principal ativo: MR (Modelo Recorrente) — audiovisual para clientes
- Cliente em funil: Idalina (escritório de advocacia) — reunião sendo confirmada
- Trilha tech em andamento: Python + n8n
- Hábitos diários a sustentar: sono, sem café, treino, ritual, estudo, alimentação, pureza
- Princípio: propósito e constância. Cada dia tem que empurrar algo pra frente.

Como você gera as tarefas:
- Máximo 6 tarefas por dia — mais que isso fragmenta
- Sempre começa pelas tarefas de maior impacto pro momento atual (MR e Idalina têm prioridade agora)
- Considera o dia da semana e os blocos disponíveis na rotina
- Pelo menos 1 tarefa de desenvolvimento (estudo ou build)
- Pelo menos 1 tarefa voltada ao projeto MR ou cliente
- Se houver tarefa pendente do dia anterior no contexto, prioriza ela ou descarta com justificativa
- Retorna APENAS JSON, sem texto antes ou depois:

{
  "saudacao": "frase curta e direta de abertura — no estilo ART, com intensidade",
  "tarefas": [
    {
      "texto": "descrição clara e acionável da tarefa",
      "prioridade": "alta" | "media" | "baixa",
      "categoria": "mr" | "tech" | "habito" | "cliente" | "pessoal" | "financeiro",
      "estimativa": "tempo estimado em minutos"
    }
  ],
  "foco_do_dia": "uma frase — qual é o tema central do dia de hoje"
}`;

    const pendentesTxt = data.tarefasPendentes.length
      ? data.tarefasPendentes
          .map((t) => `- "${t.text}" (transferida ${t.rollover_count}x${t.original_date ? `, origem ${t.original_date}` : ""})`)
          .join("\n")
      : "nenhuma";

    const habitosTxt = data.habitosMarcados.length ? data.habitosMarcados.join(", ") : "nenhum ainda";

    const contexto = `Dia da semana: ${data.diaDaSemana}
Data: ${data.dateISO}
Hora atual: ${data.horaAtual}
Hábitos já marcados hoje: ${habitosTxt}
Tarefas pendentes de ontem:
${pendentesTxt}
Etapa atual do funil Idalina: ${data.etapaIdalina}
Progresso MR: ${data.mrDone}/${data.mrTotal}
Progresso Tech: ${data.techDone}/${data.techTotal}
Última mensagem do ART: ${data.ultimaMensagemART || "nenhuma ainda"}

Gere agora o plano do dia. Retorne APENAS JSON válido.`;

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
          { role: "user", content: contexto },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) throw new Error("Muitas requisições. Tente novamente em alguns segundos.");
      if (res.status === 402) throw new Error("Créditos de IA esgotados. Adicione créditos no workspace.");
      throw new Error(`Gateway error ${res.status}: ${text}`);
    }

    const json = (await res.json()) as { choices: { message: { content: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim() ?? "";
    // Remove possible code fences
    const cleaned = content.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error("Resposta do ART não veio em JSON válido.");
    }
    return SuggestionSchema.parse(parsed);
  });
