export const JOURNEY_STATUS = {
  CONCLUIDA: "Concluída",
  EM_ANDAMENTO: "Em andamento",
  AGUARDANDO_CLIENTE: "Aguardando você",
  AGUARDANDO_ROSAN: "Aguardando a Rosan",
  PROXIMA: "Próxima etapa",
} as const;
export type JourneyStatus = keyof typeof JOURNEY_STATUS;
export const JOURNEY_STATUSES = Object.keys(JOURNEY_STATUS) as JourneyStatus[];

/** Modelo padrão da Rosan. É só um ponto de partida: a equipe edita por cliente. */
export const DEFAULT_JOURNEY: Array<{ name: string; description: string }> = [
  { name: "Contratação", description: "Contrato assinado e boas-vindas." },
  { name: "Cadastro e informações iniciais", description: "Dados da empresa e do atendimento." },
  { name: "Liberação de acessos", description: "Acessos a bancos e sistemas necessários." },
  { name: "Organização financeira", description: "Estruturação de contas, categorias e documentos." },
  { name: "Preparação da rotina", description: "Definição da rotina e dos prazos de envio." },
  { name: "Início da operação", description: "Começa a rotina mensal de BPO Financeiro." },
  { name: "Primeiro fechamento", description: "Primeiro fechamento mensal e entrega dos relatórios." },
];

/** Progresso = concluídas / visíveis. Com menos de duas etapas visíveis não há base para um percentual. */
export function journeyProgress(stages: Array<{ status: string }>) {
  const total = stages.length;
  const done = stages.filter((s) => s.status === "CONCLUIDA").length;
  return { done, total, pct: total >= 2 ? Math.round((done / total) * 100) : null };
}

/** Etapa atual: a primeira que está em andamento ou aguardando; senão a próxima não concluída. */
export function currentStage<T extends { status: string }>(stages: T[]): T | null {
  return stages.find((s) => ["EM_ANDAMENTO", "AGUARDANDO_CLIENTE", "AGUARDANDO_ROSAN"].includes(s.status)) ?? stages.find((s) => s.status !== "CONCLUIDA") ?? null;
}
