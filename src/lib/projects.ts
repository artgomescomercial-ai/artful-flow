export const ACTIVE_PROJECTS = [
  {
    key: "crivo",
    title: "Crivo",
    category: "Tech / Principal",
    status: "Ativo",
    section: "construction",
    description: "Entrega de sites e sistemas. Operação conjunta com a esposa — ela tem portfólio e cases com resultado. Alimentado diretamente pelos estudos de programação (DevClub + ADS).",
    badge: "🔨 Projeto principal",
    accent: "primary",
  },
  {
    key: "tech",
    title: "Trilha Tech",
    category: "Tech / Estudo",
    status: "Ativo",
    section: "construction",
    description: "Base de tudo. DevClub fullstack (Rodolfo Mori) + Tecnólogo ADS (Educa Mais Brasil). Cada aula é um tijolo do Crivo.",
    accent: "purple",
  },
  {
    key: "afiliado",
    title: "Afiliado + Grupo WhatsApp",
    category: "Digital / Renda extra",
    status: "Ativo — em estruturação",
    section: "construction",
    description: "Retomada pelo resultado da primeira comissão. Estratégia: grupo no WhatsApp enviando links de promoção. Nicho e segmento ainda a definir.",
    accent: "success",
  },
  {
    key: "edicao_pj",
    title: "Edição PJ",
    category: "Audiovisual / Renda",
    status: "Ativo",
    section: "running",
    description: "Contrato PJ com produtora. R$50 por vídeo entregue. Pacotes de 8, 15 ou 30 vídeos. Prazo de 7 dias por pacote. Primeira entrega concluída via DaVinci Resolve.",
    accent: "primary",
  },
  {
    key: "ceisc",
    title: "Ceisc",
    category: "Trabalho fixo",
    status: "Ativo — pilar financeiro",
    section: "running",
    description: "Operador audiovisual. Gravações e lives usando vMix. Meta de se tornar referência técnica em vMix.",
    accent: "success",
  },
] as const;

export type ProjectKey = (typeof ACTIVE_PROJECTS)[number]["key"];

export function summarizeProjects(items: { plan_key: string; done: boolean }[]) {
  return ACTIVE_PROJECTS.map((project) => {
    const projectItems = items.filter((item) => item.plan_key === project.key);
    return {
      name: project.title,
      done: projectItems.filter((item) => item.done).length,
      total: projectItems.length,
    };
  });
}