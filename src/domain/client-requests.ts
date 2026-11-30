/** Solicitações ao cliente: estados, rótulos e regras simples (sem acesso ao banco). */
export const REQUEST_STATUS = {
  RASCUNHO: "Rascunho",
  PUBLICADA: "Pendente",
  EM_ANALISE: "Em análise pela Rosan",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
} as const;
export type RequestStatus = keyof typeof REQUEST_STATUS;

export const REQUEST_KIND = { GERAL: "Pendência", DESPESA_A_IDENTIFICAR: "Despesa a identificar", DOCUMENTO: "Documento" } as const;
export type RequestKind = keyof typeof REQUEST_KIND;

/** O cliente retorna por canais externos ao portal. */
export const REQUEST_CHANNEL = { WHATSAPP: "WhatsApp (grupo do atendimento)", EMAIL: "E-mail" } as const;
export type RequestChannel = keyof typeof REQUEST_CHANNEL;

export const REQUEST_CATEGORIES = ["Documentos", "Despesa a Identificar", "Conferência de lançamento", "Informação cadastral", "Outros"] as const;

/** Pendências que ainda pedem ação (de qualquer lado). */
export const OPEN_STATUSES: RequestStatus[] = ["PUBLICADA", "EM_ANALISE"];

export const REPORT_TYPE = { FLUXO_CAIXA: "Fluxo de caixa", CONTAS_PAGAR: "Contas a pagar", CONTAS_RECEBER: "Contas a receber", FECHAMENTO: "Fechamento financeiro mensal", OUTRO: "Outro relatório" } as const;
export type ReportType = keyof typeof REPORT_TYPE;
export const MAX_REPORT_BYTES = 8 * 1024 * 1024;
export const REPORT_MIMES = ["application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel", "text/csv", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export const competenceLabel = (c: string) => {
  const [y, m] = c.split("-");
  const names = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  return `${names[Number(m) - 1] ?? c} de ${y}`;
};
