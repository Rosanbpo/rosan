/** Solicitações ao cliente: estados, rótulos e regras simples (sem acesso ao banco). */
export const REQUEST_STATUS = {
  RASCUNHO: "Rascunho",
  PUBLICADA: "Pendente",
  EM_ANALISE: "Em análise pela Rosan",
  CLIENTE_INFORMOU_ENVIO: "Cliente informou envio por e-mail",
  AGUARDANDO_CLIENTE: "Aguardando retorno do cliente",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
} as const;
export type RequestStatus = keyof typeof REQUEST_STATUS;

export const REQUEST_KIND = { VALOR: "Valor a identificar", DOCUMENTO: "Documento solicitado", INFORMACAO: "Informação adicional", GERAL: "Outra solicitação" } as const;
export type RequestKind = keyof typeof REQUEST_KIND;

/** O cliente retorna por canais externos ao portal. */
export const REQUEST_CHANNEL = { WHATSAPP: "WhatsApp (grupo do atendimento)", EMAIL: "E-mail" } as const;
export type RequestChannel = keyof typeof REQUEST_CHANNEL;

export const REQUEST_CATEGORIES = ["Documentos", "Despesa a Identificar", "Conferência de lançamento", "Informação cadastral", "Outros"] as const;

/** Pendências que ainda pedem ação (de qualquer lado). */
export const OPEN_STATUSES: RequestStatus[] = ["PUBLICADA", "AGUARDANDO_CLIENTE", "EM_ANALISE", "CLIENTE_INFORMOU_ENVIO"];
/** O cliente só preenche respostas quando a bola está com ele. */
export const CLIENT_CAN_ANSWER: RequestStatus[] = ["PUBLICADA", "AGUARDANDO_CLIENTE"];
/** Aguardam conferência da Rosan. */
export const NEEDS_REVIEW: RequestStatus[] = ["EM_ANALISE", "CLIENTE_INFORMOU_ENVIO"];

export const QUESTION_TYPE = { TEXT: "Resposta livre", YES_NO: "Sim ou não" } as const;
export type QuestionType = keyof typeof QUESTION_TYPE;

export const QUESTION_CATEGORIES = ["Valores a identificar", "Notas fiscais", "Faturas e cartões", "Comprovantes", "Despesas", "Receitas", "Outras informações"] as const;

/** Biblioteca inicial. A ordem importa: "pai" vem antes do filho (pergunta condicionada à resposta Sim). */
export const DEFAULT_QUESTIONS: Array<{ key: string; parent?: string; category: (typeof QUESTION_CATEGORIES)[number]; label: string; type: QuestionType; kinds: RequestKind[]; docOnYes?: boolean; docLabel?: string }> = [
  { key: "refere", category: "Valores a identificar", label: "A que se refere esse pagamento?", type: "TEXT", kinds: ["VALOR"] },
  { key: "recebeu", category: "Valores a identificar", label: "Quem recebeu esse pagamento?", type: "TEXT", kinds: ["VALOR"] },
  { key: "finalidade", category: "Valores a identificar", label: "Qual a finalidade desse pagamento?", type: "TEXT", kinds: ["VALOR"] },
  { key: "fornecedor", category: "Valores a identificar", label: "A qual fornecedor ou prestador esse pagamento se refere?", type: "TEXT", kinds: ["VALOR"] },
  { key: "nf", category: "Notas fiscais", label: "Existe nota fiscal?", type: "YES_NO", kinds: ["VALOR", "DOCUMENTO"], docOnYes: true, docLabel: "Nota fiscal" },
  { key: "nf_num", parent: "nf", category: "Notas fiscais", label: "Qual o número da nota fiscal?", type: "TEXT", kinds: ["VALOR", "DOCUMENTO"] },
  { key: "fatura_ref", category: "Faturas e cartões", label: "A qual cartão ou conta essa fatura se refere?", type: "TEXT", kinds: ["DOCUMENTO", "INFORMACAO"] },
  { key: "comprovante", category: "Comprovantes", label: "Existe comprovante desse pagamento?", type: "YES_NO", kinds: ["VALOR", "DOCUMENTO"], docOnYes: true, docLabel: "Comprovante" },
  { key: "despesa_natureza", category: "Despesas", label: "Essa despesa é da empresa ou pessoal?", type: "TEXT", kinds: ["VALOR", "INFORMACAO"] },
  { key: "receita_origem", category: "Receitas", label: "De qual cliente ou serviço é esse recebimento?", type: "TEXT", kinds: ["VALOR", "INFORMACAO"] },
  { key: "obs", category: "Outras informações", label: "Há alguma observação sobre esse lançamento?", type: "TEXT", kinds: ["VALOR", "INFORMACAO", "GERAL"] },
];

export interface QuestionLite { id: string; label: string; type: string; required: boolean; parentId: string | null; docOnYes: boolean; docLabel: string | null }
export type AnswerMap = Map<string, string>;

/** Pergunta condicionada só aparece quando a pergunta-mãe foi respondida SIM. */
export function visibleQuestions<T extends QuestionLite>(questions: T[], answers: AnswerMap): T[] {
  return questions.filter((q) => !q.parentId || (answers.get(q.parentId) ?? "").toUpperCase() === "SIM");
}

/** Perguntas obrigatórias visíveis ainda sem resposta. */
export function missingRequired<T extends QuestionLite>(questions: T[], answers: AnswerMap): T[] {
  return visibleQuestions(questions, answers).filter((q) => q.required && !(answers.get(q.id) ?? "").trim());
}

export const ROSAN_CONTACT_EMAIL = "contato@rosanfinancas.com.br";

/** E-mail único para vários documentos. O assunto segue o padrão usado no filtro do Gmail ("Respostas do Portal"). */
export function buildDocsMail(company: string, items: Array<{ label: string; code: string }>) {
  const subject = `${company} - Envio de documentação solicitado pela Rosan - Portal do Cliente`;
  const lines = items.map((i, n) => `${n + 1}. ${i.label} (referência ${i.code})`);
  const body = [`Empresa: ${company}`, "", "Documentos que estou enviando:", ...lines, "", "Anexe os arquivos correspondentes a esta mensagem antes de enviar."].join("\n");
  const href = `mailto:${ROSAN_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { to: ROSAN_CONTACT_EMAIL, subject, body, href };
}

export const REPORT_TYPE = { FLUXO_CAIXA: "Fluxo de caixa", CONTAS_PAGAR: "Contas a pagar", CONTAS_RECEBER: "Contas a receber", FECHAMENTO: "Fechamento financeiro mensal", OUTRO: "Outro relatório" } as const;
export type ReportType = keyof typeof REPORT_TYPE;
export const MAX_REPORT_BYTES = 8 * 1024 * 1024;
export const REPORT_MIMES = ["application/pdf", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel", "text/csv", "image/png", "image/jpeg", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

export const competenceLabel = (c: string) => {
  const [y, m] = c.split("-");
  const names = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  return `${names[Number(m) - 1] ?? c} de ${y}`;
};
