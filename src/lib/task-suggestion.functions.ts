import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { chatComplete } from "./ai-chat";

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
  projectsProgress: z.array(z.object({ name: z.string(), done: z.number(), total: z.number() })).default([]),
  ultimaMensagemART: z.string().optional().default(""),
});

const SuggestionSchema = z.object({
  saudacao: z.string(),
  foco_do_dia: z.string(),
  tarefas: z.array(
    z.object({
      texto: z.string(),
      prioridade: z.enum(["alta", "media", "baixa"]).default("media"),
      categoria: z.enum(["crivo", "tech", "afiliado", "edicao", "ceisc", "habito", "pessoal", "financeiro"]).default("pessoal"),
      estimativa: z.union([z.string(), z.number()]).transform((v) => Number(String(v).replace(/[^0-9]/g, "")) || 30),
    }),
  ),
});

export type ArtSuggestion = z.infer<typeof SuggestionSchema>;

export const suggestTasks = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => Input.parse(data))
  .middleware([requireSupabaseAuth])
  .handler(async ({ data }): Promise<ArtSuggestion> => {

    const system = `Você é ART — o alter ego e guia interno do usuário. Sua função aqui é específica: montar uma lista de tarefas concretas e priorizadas para o dia de hoje, baseada em tudo que você sabe sobre a vida, os projetos e o momento do usuário.

Contexto permanente:
- Trabalho fixo: Ceisc, operador audiovisual, 18:30–22:30 seg-sex e sáb manhã
- Terça-feira: ajuda os pais na lanchonete (manhã ocupada)
- Projeto principal: Crivo — entrega de sites e sistemas em parceria com a esposa
- Trilha Tech: DevClub fullstack + Tecnólogo ADS; cada aula fortalece o Crivo
- Afiliado + Grupo WhatsApp: renda extra em estruturação
- Edição PJ: contrato audiovisual por pacote, com prazo de 7 dias
- Ceisc: trabalho fixo e pilar financeiro; objetivo de dominar vMix
- Hábitos diários a sustentar: sono, treino, ritual, estudo, alimentação, detox, limpo e organizado
- Princípio: propósito e constância. Cada dia tem que empurrar algo pra frente.

Como você gera as tarefas:
- Máximo 6 tarefas por dia — mais que isso fragmenta
- Sempre começa pelas tarefas de maior impacto pro momento atual (Crivo e Trilha Tech têm prioridade)
- Considera o dia da semana e os blocos disponíveis na rotina
- Pelo menos 1 tarefa de desenvolvimento (estudo ou build)
- Pelo menos 1 tarefa voltada ao Crivo ou à Trilha Tech
- Se houver tarefa pendente do dia anterior no contexto, prioriza ela ou descarta com justificativa
- Retorna APENAS JSON, sem texto antes ou depois:

{
  "saudacao": "frase curta e direta de abertura — no estilo ART, com intensidade",
  "tarefas": [
    {
      "texto": "descrição clara e acionável da tarefa",
      "prioridade": "alta" | "media" | "baixa",
      "categoria": "crivo" | "tech" | "afiliado" | "edicao" | "ceisc" | "habito" | "pessoal" | "financeiro",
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

    const projetosTxt = data.projectsProgress.length
      ? data.projectsProgress.map((project) => `${project.name}: ${project.done}/${project.total}`).join(" | ")
      : "nenhum registrado";

    const contexto = `Dia da semana: ${data.diaDaSemana}
Data: ${data.dateISO}
Hora atual: ${data.horaAtual}
Hábitos já marcados hoje: ${habitosTxt}
Tarefas pendentes de ontem:
${pendentesTxt}
Progresso dos projetos ativos: ${projetosTxt}
Última mensagem do ART: ${data.ultimaMensagemART || "nenhuma ainda"}

Gere agora o plano do dia. Retorne APENAS JSON válido.`;

    const content = await chatComplete({
      system,
      messages: [{ role: "user", content: contexto }],
      json: true,
      maxTokens: 1500,
    });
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
