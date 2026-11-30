import "server-only";
import { esc, layout } from "./portal-mail";

export interface Rendered { subject: string; html: string; text: string }

const first = (n: string) => n.split(" ")[0] ?? n;

export function tplRequestsPublished(userName: string, clientName: string, count: number, url: string): Rendered {
  const many = count > 1;
  const subject = many ? `${count} novas pendências no seu portal — Rosan Finanças` : "Nova pendência no seu portal — Rosan Finanças";
  const msg = many ? `Há ${count} novas pendências para você acompanhar no portal de ${clientName}.` : `Há uma nova pendência para você acompanhar no portal de ${clientName}.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Acesse: ${url}`, html: layout(subject, `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p><p>O portal mostra o que precisa ser feito e por qual canal enviar o retorno (WhatsApp ou e-mail).</p>`, { label: "Ver pendências", url }) };
}

export function tplRequestUpdated(userName: string, clientName: string, url: string): Rendered {
  const subject = "Atualização em uma pendência — Rosan Finanças";
  const msg = `Houve uma atualização em uma pendência de ${clientName}.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Acesse: ${url}`, html: layout("Atualização em uma pendência", `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p>`, { label: "Ver no portal", url }) };
}

export function tplReportPublished(userName: string, clientName: string, count: number, url: string): Rendered {
  const subject = count > 1 ? `${count} novos relatórios disponíveis — Rosan Finanças` : "Novo relatório disponível — Rosan Finanças";
  const msg = count > 1 ? `${count} novos relatórios de ${clientName} já estão no portal.` : `Um novo relatório de ${clientName} já está no portal.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Acesse: ${url}`, html: layout(subject, `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p>`, { label: "Abrir relatórios", url }) };
}

export function tplClosingPublished(userName: string, clientName: string, competence: string, url: string): Rendered {
  const subject = `Fechamento de ${competence} disponível — Rosan Finanças`;
  const msg = `O fechamento de ${competence} de ${clientName} foi disponibilizado no portal.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Acesse: ${url}`, html: layout(`Fechamento de ${competence}`, `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p>`, { label: "Ver fechamento", url }) };
}

export function tplMeeting(userName: string, clientName: string, kind: "created" | "changed" | "cancelled", title: string, when: string, url: string): Rendered {
  const subject = kind === "created" ? "Reunião agendada — Rosan Finanças" : kind === "changed" ? "Reunião reagendada ou atualizada — Rosan Finanças" : "Reunião cancelada — Rosan Finanças";
  const msg = kind === "created" ? `Uma reunião com a Rosan foi agendada para ${clientName}: ${title}, ${when}.` : kind === "changed" ? `Os dados da reunião “${title}” de ${clientName} mudaram. Agora: ${when}.` : `A reunião “${title}” de ${clientName}, marcada para ${when}, foi cancelada.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Detalhes: ${url}`, html: layout(subject, `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p>`, { label: "Ver reunião", url }) };
}

export function tplCommitments(userName: string, clientName: string, url: string): Rendered {
  const subject = "Novos compromissos no seu portal — Rosan Finanças";
  const msg = `Após nossa reunião, novos compromissos foram registrados no portal de ${clientName}. Acesse para conferir as atividades e os prazos combinados.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Acesse: ${url}`, html: layout(subject, `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p>`, { label: "Ver compromissos", url }) };
}

export function tplCommitmentChanged(userName: string, clientName: string, title: string, what: string, url: string): Rendered {
  const subject = "Atualização em um compromisso — Rosan Finanças";
  const msg = `O compromisso “${title}” de ${clientName} foi atualizado: ${what}.`;
  return { subject, text: `Olá, ${first(userName)}! ${msg} Acesse: ${url}`, html: layout(subject, `<p>Olá, ${esc(first(userName))}!</p><p>${esc(msg)}</p>`, { label: "Ver compromissos", url }) };
}
