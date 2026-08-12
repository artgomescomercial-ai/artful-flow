export const HABITS = [
  { key: "sono", label: "Sono até 23:30", emoji: "🌙" },
  { key: "sem_cafe", label: "Sem café", emoji: "☕" },
  { key: "treino", label: "Treino", emoji: "💪" },
  { key: "ritual", label: "Ritual matinal", emoji: "✍️" },
  { key: "estudo", label: "Estudo / Build", emoji: "💻" },
  { key: "alimentacao", label: "Alimentação limpa", emoji: "🥗" },
  { key: "pureza", label: "Pureza", emoji: "🤍" },
  { key: "limpo_organizado", label: "Limpo e organizado", emoji: "🧹" },
] as const;

export type HabitKey = (typeof HABITS)[number]["key"];
