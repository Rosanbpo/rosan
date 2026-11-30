export const MEETING_STATUS = { AGENDADA: "Agendada", REALIZADA: "Realizada", CANCELADA: "Cancelada", REAGENDADA: "Reagendada" } as const;
export type MeetingStatus = keyof typeof MEETING_STATUS;
export const MEETING_FORMAT = { ONLINE: "Online", PRESENCIAL: "Presencial" } as const;
export type MeetingFormat = keyof typeof MEETING_FORMAT;
export const MEETING_TYPE = { IMPLANTACAO: "Implantação", ACOMPANHAMENTO: "Acompanhamento financeiro", ALINHAMENTO: "Alinhamento", RESULTADOS: "Apresentação de resultados", OUTRA: "Outra" } as const;
export type MeetingType = keyof typeof MEETING_TYPE;
/** Reuniões que ainda vão acontecer. */
export const UPCOMING_STATUSES: MeetingStatus[] = ["AGENDADA", "REAGENDADA"];

/** Só links https válidos viram botão no portal. */
export function safeLink(raw: unknown): string | null {
  const v = String(raw ?? "").trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

export const TASK_PORTAL_STATUS = { PENDENTE: "Pendente", EM_ANDAMENTO: "Em andamento", CONCLUIDA: "Concluída", ATRASADA: "Atrasada", CANCELADA: "Cancelada" } as const;
export type TaskPortalStatus = keyof typeof TASK_PORTAL_STATUS;

/** Situação mostrada ao cliente, derivada do status real da tarefa (uma única fonte de verdade). */
export function taskPortalStatus(status: string, dueAt: Date, now = new Date()): TaskPortalStatus {
  if (status === "CONCLUIDA") return "CONCLUIDA";
  if (status === "CANCELADA") return "CANCELADA";
  if (dueAt.getTime() < now.getTime()) return "ATRASADA";
  return status === "A_FAZER" ? "PENDENTE" : "EM_ANDAMENTO";
}
