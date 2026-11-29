export type ClientFlow = "CONCLUIDO" | "PENDENTE" | "EM_ANDAMENTO";

export const CLIENT_FLOW_LABEL: Record<ClientFlow, string> = {
  CONCLUIDO: "Concluído",
  PENDENTE: "Pendente",
  EM_ANDAMENTO: "Em andamento",
};

/**
 * Situação do trabalho com o cliente, derivada das tarefas:
 * sem nada aberto = Concluído; tarefa atrasada ou aguardando o cliente = Pendente; o resto = Em andamento.
 */
export function clientFlow(i: { open: number; overdue: number; waiting: number }): ClientFlow {
  if (i.open === 0 && i.waiting === 0) return "CONCLUIDO";
  if (i.overdue > 0 || i.waiting > 0) return "PENDENTE";
  return "EM_ANDAMENTO";
}
