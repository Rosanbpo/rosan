// Jornada da Consultoria Financeira Pessoal (30 dias + continuidade). Regras puras, sem Prisma.

export const SERVICE_LINES = ["BPO_FINANCEIRO", "CONSULTORIA_PF"] as const;
export type ServiceLine = (typeof SERVICE_LINES)[number];
export const SERVICE_LINE_LABEL: Record<ServiceLine, string> = {
  BPO_FINANCEIRO: "BPO Financeiro",
  CONSULTORIA_PF: "Consultoria Financeira Pessoa Física",
};

export const PF_STATUSES = [
  "NOVO_INTERESSADO",
  "AGUARDANDO_CONTRATACAO",
  "CONTRATACAO_CONFIRMADA",
  "AGUARDANDO_DIAGNOSTICO",
  "DIAGNOSTICO_EM_PREPARACAO",
  "PRIMEIRA_REUNIAO_AGENDADA",
  "DIAGNOSTICO_REALIZADO",
  "PLANEJAMENTO_EM_ELABORACAO",
  "SEGUNDA_REUNIAO_AGENDADA",
  "EXECUCAO_EM_ANDAMENTO",
  "TERCEIRA_REUNIAO_AGENDADA",
  "CONSULTORIA_CONCLUIDA",
  "AGUARDANDO_DECISAO",
  "ATIVO_APLICATIVO",
  "ATIVO_ACOMPANHAMENTO",
  "ENCERRADA",
] as const;
export type PfStatus = (typeof PF_STATUSES)[number];

export const PF_STATUS_LABEL: Record<PfStatus, string> = {
  NOVO_INTERESSADO: "Novo interessado",
  AGUARDANDO_CONTRATACAO: "Aguardando contratação",
  CONTRATACAO_CONFIRMADA: "Contratação confirmada",
  AGUARDANDO_DIAGNOSTICO: "Aguardando diagnóstico",
  DIAGNOSTICO_EM_PREPARACAO: "Diagnóstico em preparação",
  PRIMEIRA_REUNIAO_AGENDADA: "Reunião 1 agendada",
  DIAGNOSTICO_REALIZADO: "Diagnóstico realizado",
  PLANEJAMENTO_EM_ELABORACAO: "Planejamento em elaboração",
  SEGUNDA_REUNIAO_AGENDADA: "Reunião 2 agendada",
  EXECUCAO_EM_ANDAMENTO: "Execução e acompanhamento",
  TERCEIRA_REUNIAO_AGENDADA: "Reunião 3 agendada",
  CONSULTORIA_CONCLUIDA: "Consultoria concluída",
  AGUARDANDO_DECISAO: "Aguardando decisão de continuidade",
  ATIVO_APLICATIVO: "Cliente ativo — aplicativo",
  ATIVO_ACOMPANHAMENTO: "Cliente ativo — acompanhamento mensal",
  ENCERRADA: "Consultoria encerrada",
};

export const PF_CONTINUITY = [
  "SEGUIR_SOZINHO",
  "ACOMPANHAMENTO_MENSAL",
  "INTERESSE",
  "ENCERROU",
  "NAO_DESEJA",
] as const;
export type PfContinuity = (typeof PF_CONTINUITY)[number];
export const PF_CONTINUITY_LABEL: Record<PfContinuity, string> = {
  SEGUIR_SOZINHO: "Seguir sozinha com o ROSAN LIFE",
  ACOMPANHAMENTO_MENSAL: "Contratou o acompanhamento mensal",
  INTERESSE: "Demonstrou interesse em continuar",
  ENCERROU: "Encerrou a consultoria",
  NAO_DESEJA: "Não deseja continuar",
};

export const PF_STAGE_STATUSES = [
  "NAO_INICIADA",
  "EM_ANDAMENTO",
  "CONCLUIDA",
  "PENDENTE",
] as const;
export type PfStageStatus = (typeof PF_STAGE_STATUSES)[number];
export const PF_STAGE_STATUS_LABEL: Record<PfStageStatus, string> = {
  NAO_INICIADA: "Não iniciada",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  PENDENTE: "Pendente",
};

export const PF_MEETING_KINDS = [
  "REUNIAO_1",
  "REUNIAO_2",
  "REUNIAO_3",
  "MENSAL",
  "EXTRAORDINARIA",
] as const;
export type PfMeetingKind = (typeof PF_MEETING_KINDS)[number];
export const PF_MEETING_KIND_LABEL: Record<PfMeetingKind, string> = {
  REUNIAO_1: "Reunião 1 — Diagnóstico",
  REUNIAO_2: "Reunião 2 — Planejamento",
  REUNIAO_3: "Reunião 3 — Avaliação e encerramento",
  MENSAL: "Reunião mensal",
  EXTRAORDINARIA: "Reunião extraordinária",
};
/** As três reuniões da jornada: só existe uma de cada. */
export const PF_CORE_MEETINGS = [
  "REUNIAO_1",
  "REUNIAO_2",
  "REUNIAO_3",
] as const;
export const PF_MEETING_STATUSES = [
  "PREVISTA",
  "REALIZADA",
  "REMARCADA",
  "CANCELADA",
] as const;
export type PfMeetingStatus = (typeof PF_MEETING_STATUSES)[number];
export const PF_MEETING_STATUS_LABEL: Record<PfMeetingStatus, string> = {
  PREVISTA: "Prevista",
  REALIZADA: "Realizada",
  REMARCADA: "Remarcada",
  CANCELADA: "Cancelada",
};

export const PF_ACTION_STATUSES = [
  "PENDENTE",
  "EM_ANDAMENTO",
  "CONCLUIDA",
  "CANCELADA",
] as const;
export type PfActionStatus = (typeof PF_ACTION_STATUSES)[number];
export const PF_ACTION_STATUS_LABEL: Record<PfActionStatus, string> = {
  PENDENTE: "Pendente",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

export interface PfStage {
  n: number;
  name: string;
  /** Status do sistema ao concluir a etapa. */
  doneStatus: PfStatus;
  /** Entrega ao cliente, quando houver. */
  deliverable?: string;
  items: string[];
}

/** As 9 etapas da jornada. Antes da contratação (novo interessado, aguardando) vale só o status. */
export const PF_STAGES: PfStage[] = [
  {
    n: 1,
    name: "Contratação e boas-vindas",
    doneStatus: "CONTRATACAO_CONFIRMADA",
    items: [
      "Aceite da cliente",
      "Formalização",
      "Confirmar o pagamento",
      "Cadastrar no sistema administrativo",
      "Enviar a mensagem de boas-vindas",
    ],
  },
  {
    n: 2,
    name: "Onboarding",
    doneStatus: "AGUARDANDO_DIAGNOSTICO",
    items: [
      "Enviar o formulário de diagnóstico",
      "Solicitar as informações necessárias",
      "Liberar o acesso ao ROSAN LIFE",
      "Agendar a Reunião 1",
    ],
  },
  {
    n: 3,
    name: "Reunião 1 — Diagnóstico",
    doneStatus: "DIAGNOSTICO_REALIZADO",
    deliverable: "Diagnóstico financeiro",
    items: [
      "Realizar a Reunião 1",
      "Entregar o diagnóstico financeiro (Raio-X)",
    ],
  },
  {
    n: 4,
    name: "Análise financeira",
    doneStatus: "PLANEJAMENTO_EM_ELABORACAO",
    items: [
      "Conferir as respostas do formulário",
      "Analisar receitas e despesas",
      "Analisar cartões e dívidas",
      "Elaborar o diagnóstico financeiro",
    ],
  },
  {
    n: 5,
    name: "Reunião 2 — Planejamento",
    doneStatus: "EXECUCAO_EM_ANDAMENTO",
    deliverable: "Planejamento Financeiro Mensal",
    items: [
      "Montar o orçamento mensal",
      "Definir limites por categoria",
      "Definir prioridades",
      "Definir reserva e metas",
      "Montar o plano de ação",
      "Agendar a Reunião 2",
      "Realizar a Reunião 2",
      "Ensinar a usar o ROSAN LIFE",
    ],
  },
  {
    n: 6,
    name: "Execução e acompanhamento",
    doneStatus: "TERCEIRA_REUNIAO_AGENDADA",
    items: [
      "Acompanhar os registros da cliente no ROSAN LIFE",
      "Fazer as revisões semanais",
      "Ajustar o orçamento, se necessário",
      "Acompanhar o cumprimento do plano de ação",
      "Agendar a Reunião 3",
    ],
  },
  {
    n: 7,
    name: "Reunião 3 — Avaliação",
    doneStatus: "CONSULTORIA_CONCLUIDA",
    items: ["Realizar a Reunião 3", "Avaliar os resultados dos 30 dias"],
  },
  {
    n: 8,
    name: "Encerramento",
    doneStatus: "AGUARDANDO_DECISAO",
    deliverable: "Relatório de encerramento",
    items: [
      "Enviar o resumo final",
      "Confirmar os 30 dias",
      "Informar os 3 meses gratuitos do aplicativo",
    ],
  },
  {
    n: 9,
    name: "Oferta de acompanhamento mensal",
    doneStatus: "ATIVO_APLICATIVO",
    items: [
      "Apresentar as opções de continuidade",
      "Registrar a decisão da cliente",
    ],
  },
];

export const itemKey = (stage: number, i: number) => `${stage}.${i}`;

/** Etapa atual (1 a 9) a partir do status. Antes da contratação confirmada devolve 0. */
export function stageOfStatus(s: PfStatus): number {
  switch (s) {
    case "NOVO_INTERESSADO":
    case "AGUARDANDO_CONTRATACAO":
      return 0;
    case "CONTRATACAO_CONFIRMADA":
      return 2;
    case "AGUARDANDO_DIAGNOSTICO":
    case "DIAGNOSTICO_EM_PREPARACAO":
    case "PRIMEIRA_REUNIAO_AGENDADA":
      return 3;
    case "DIAGNOSTICO_REALIZADO":
      return 4;
    case "PLANEJAMENTO_EM_ELABORACAO":
    case "SEGUNDA_REUNIAO_AGENDADA":
      return 5;
    case "EXECUCAO_EM_ANDAMENTO":
      return 6;
    case "TERCEIRA_REUNIAO_AGENDADA":
      return 7;
    case "CONSULTORIA_CONCLUIDA":
      return 8;
    case "AGUARDANDO_DECISAO":
    case "ATIVO_APLICATIVO":
    case "ATIVO_ACOMPANHAMENTO":
    case "ENCERRADA":
      return 9;
  }
}

/** Soma dias a uma data YYYY-MM-DD (sem fuso). */
export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function addMonthsIso(iso: string, months: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

/** Prazos derivados: fim dos 30 dias (início + 30) e fim do bônus de 3 meses do app. */
export function pfDeadlines(p: {
  startDate?: string | null;
  appBonusStart?: string | null;
}) {
  return {
    endDate: p.startDate ? addDaysIso(p.startDate, 30) : null,
    appBonusEnd: p.appBonusStart ? addMonthsIso(p.appBonusStart, 3) : null,
  };
}

/** Status que cada decisão de continuidade leva. Interesse ainda deixa a decisão em aberto. */
export function statusForContinuity(c: PfContinuity): PfStatus {
  switch (c) {
    case "ACOMPANHAMENTO_MENSAL":
      return "ATIVO_ACOMPANHAMENTO";
    case "SEGUIR_SOZINHO":
      return "ATIVO_APLICATIVO";
    case "INTERESSE":
      return "AGUARDANDO_DECISAO";
    case "ENCERROU":
    case "NAO_DESEJA":
      return "ENCERRADA";
  }
}

/** Situação de cada etapa a partir dos itens marcados (usada ao criar os registros e ao marcar itens). */
export function stageStatusFromItems(
  stage: number,
  done: Iterable<string>,
): PfStageStatus {
  const set = new Set(done);
  const def = PF_STAGES.find((s) => s.n === stage);
  if (!def) return "NAO_INICIADA";
  const n = def.items.filter((_, i) => set.has(itemKey(stage, i))).length;
  return n === 0
    ? "NAO_INICIADA"
    : n === def.items.length
      ? "CONCLUIDA"
      : "EM_ANDAMENTO";
}

/** Progresso da jornada: etapas concluídas de 9. */
export function pfProgress(stages: { status: PfStageStatus }[]) {
  const done = stages.filter((s) => s.status === "CONCLUIDA").length;
  return {
    done,
    total: PF_STAGES.length,
    pct: Math.round((done / PF_STAGES.length) * 100),
  };
}

export type PfAlert = {
  kind: "reuniao_atrasada" | "etapa_pendente" | "prazo" | "acao_atrasada";
  text: string;
};

/** Pontos de atenção da consultoria. Só olha o que está registrado; não inventa datas. */
export function pfAlerts(i: {
  today: string;
  status: PfStatus;
  endDate: string | null;
  meetings: {
    kind: PfMeetingKind;
    status: PfMeetingStatus;
    plannedOn: string | null;
  }[];
  stages: { stage: number; status: PfStageStatus }[];
  actions: { status: PfActionStatus; dueOn: string | null }[];
}): PfAlert[] {
  const out: PfAlert[] = [];
  for (const m of i.meetings)
    if (m.status === "PREVISTA" && m.plannedOn && m.plannedOn < i.today)
      out.push({
        kind: "reuniao_atrasada",
        text: `${PF_MEETING_KIND_LABEL[m.kind]} estava prevista para ${m.plannedOn.slice(8, 10)}/${m.plannedOn.slice(5, 7)} e não foi registrada`,
      });
  for (const s of i.stages)
    if (s.status === "PENDENTE")
      out.push({
        kind: "etapa_pendente",
        text: `Etapa ${s.stage} (${PF_STAGES.find((x) => x.n === s.stage)?.name}) está pendente`,
      });
  const ongoing =
    PF_STATUSES.indexOf(i.status) >=
      PF_STATUSES.indexOf("CONTRATACAO_CONFIRMADA") &&
    PF_STATUSES.indexOf(i.status) <
      PF_STATUSES.indexOf("CONSULTORIA_CONCLUIDA");
  if (ongoing && i.endDate) {
    const days = Math.round(
      (Date.parse(`${i.endDate}T12:00:00Z`) -
        Date.parse(`${i.today}T12:00:00Z`)) /
        86_400_000,
    );
    if (days < 0)
      out.push({
        kind: "prazo",
        text: `O prazo de 30 dias terminou há ${-days} ${-days === 1 ? "dia" : "dias"} e a consultoria não foi concluída`,
      });
    else if (days <= 7)
      out.push({
        kind: "prazo",
        text:
          days === 0
            ? "Os 30 dias terminam hoje"
            : `Faltam ${days} ${days === 1 ? "dia" : "dias"} para o fim dos 30 dias`,
      });
  }
  for (const a of i.actions)
    if (
      (a.status === "PENDENTE" || a.status === "EM_ANDAMENTO") &&
      a.dueOn &&
      a.dueOn < i.today
    )
      out.push({
        kind: "acao_atrasada",
        text: `Ação do plano com prazo vencido em ${a.dueOn.slice(8, 10)}/${a.dueOn.slice(5, 7)}`,
      });
  return out;
}
