import { CATEGORY_LABEL, TASK_CATEGORIES } from "@/domain/enums";
import { DEFAULT_CLOSING_ITEMS } from "@/domain/closing";
import { SYSTEM_MESSAGES } from "@/domain/crm-messages";
import { DECISIONS, IMPL_STATUS, KINDS, normalizeName, VALIDATION, type ImplStatus, type Kind, type Validation } from "@/domain/inventory";
import { IMPLANTATION_STEPS } from "@/domain/implantation";
import { PLAN_PRESETS } from "@/domain/plans";
import { assertCan, ValidationError, type Actor } from "@/domain/permissions";
import { ROLE_LABEL } from "@/domain/enums";
import { normalizePop, parsePop, type PopBlock } from "@/domain/pop-markup";
import { prisma } from "../db";
import { listEsteirasFor } from "./esteiras";
import { GOAL_METRICS } from "./goals";

/** Item encontrado pelo levantamento (ainda não gravado). */
export interface Candidate {
  kind: Kind;
  name: string;
  description?: string;
  category?: string;
  area?: string;
  sourceModule: string;
  sourceType: string;
  sourceId: string;
  sourceHref?: string;
  impl: ImplStatus;
  pendencies: string[];
}

async function audit(actor: Actor, entityId: string, action: string, summary: string) {
  await prisma.auditEvent.create({ data: { organizationId: actor.organizationId, actorId: actor.userId, entityType: "StructureInventory", entityId, action, summary } });
}

const clip = (s: string | null | undefined, n = 280) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/**
 * Lê a Central (só leitura) e devolve o que existe. Não grava nada.
 * Regra do status: IMPLEMENTADO só quando o registro existe, tem conteúdo e, quando há uso a comprovar, há registro de uso.
 */
export async function collectInventory(organizationId: string): Promise<Candidate[]> {
  const org = organizationId;
  const [esteiras, templates, procedures, assets, materials, overrides, sharedMsgs, closingTpl, goals, culture, pricing, counts, lastRuns, users] = await Promise.all([
    listEsteirasFor(org),
    prisma.routineTemplate.findMany({ where: { organizationId: org, exclusiveClientId: null, archivedAt: null }, include: { _count: { select: { checklistItems: true, recurrences: true } } }, orderBy: { name: "asc" } }),
    prisma.procedure.findMany({ where: { organizationId: org, clientId: null, status: { not: "ARQUIVADO" } }, orderBy: { title: "asc" } }),
    prisma.journeyAsset.findMany({ where: { organizationId: org }, orderBy: [{ stage: "asc" }, { position: "asc" }] }),
    prisma.material.findMany({ where: { organizationId: org }, orderBy: { title: "asc" } }),
    prisma.systemMessageOverride.findMany({ where: { organizationId: org } }),
    prisma.messageTemplate.findMany({ where: { organizationId: org, shared: true }, orderBy: { title: "asc" } }),
    prisma.checklistTemplate.findMany({ where: { organizationId: org } }),
    prisma.goalTarget.findMany({ where: { organizationId: org } }),
    prisma.companyCulture.findFirst({ where: { organizationId: org } }),
    prisma.pricingSheet.findFirst({ where: { organizationId: org } }),
    Promise.all([
      prisma.lead.count({ where: { organizationId: org } }),
      prisma.proposal.count({ where: { organizationId: org } }),
      prisma.contract.count({ where: { organizationId: org } }),
      prisma.clientVaultItem.count({ where: { client: { organizationId: org } } }),
      prisma.clientNps.count({ where: { organizationId: org } }),
      prisma.marketingIdea.count({ where: { organizationId: org } }),
      prisma.appointment.count({ where: { organizationId: org } }),
      prisma.agendaFeed.count({ where: { organizationId: org } }),
      prisma.portalUser.count({ where: { organizationId: org } }),
      prisma.contractSignLink.count({ where: { organizationId: org } }),
      prisma.pfJourney.count({ where: { organizationId: org } }),
      prisma.project.count({ where: { organizationId: org } }),
      prisma.client.count({ where: { organizationId: org } }),
      prisma.task.count({ where: { organizationId: org } }),
      prisma.timeEntry.count({ where: { organizationId: org } }),
    ]),
    prisma.schedulerRun.findMany({ where: { startedAt: { gte: new Date(Date.now() - 7 * 86_400_000) } }, orderBy: { startedAt: "desc" }, take: 30 }),
    prisma.membership.findMany({ where: { organizationId: org }, select: { role: true } }),
  ]);
  const out: Candidate[] = [];
  const add = (c: Omit<Candidate, "pendencies"> & { pendencies?: string[] }) => out.push({ pendencies: [], ...c });

  // Jornadas (esteiras) e prazos
  for (const e of esteiras) {
    const tasks = e.stages.flatMap((s) => s.tasks);
    const noList = tasks.filter((t) => t.items.length === 0).length;
    const days = tasks.reduce((m, t) => Math.max(m, t.day), 0);
    add({
      kind: "JORNADA", name: `Esteira: ${e.name}`, category: "Jornada do cliente", area: "Operação", sourceModule: "Esteiras", sourceType: "esteira", sourceId: e.slug, sourceHref: `/esteiras/${e.slug}`,
      description: `${e.stages.length} etapas, ${tasks.length} tarefas, prazo total de ${days} dias${e.custom ? ". Editada na Central." : "."} ${clip(e.summary, 160)}`,
      impl: tasks.length === 0 ? "PENDENTE" : noList > 0 ? "PARCIAL" : "IMPLEMENTADO",
      pendencies: [...(tasks.length === 0 ? ["Esteira sem tarefas."] : []), ...(noList ? [`${noList} tarefa(s) sem checklist.`] : [])],
    });
    add({ kind: "PRAZO", name: `Prazo da esteira: ${e.name}`, description: `Da primeira à última tarefa: ${days} dias corridos a partir da data de início da etapa.`, category: "Prazos", area: "Operação", sourceModule: "Esteiras", sourceType: "esteira-prazo", sourceId: e.slug, sourceHref: `/esteiras/${e.slug}`, impl: tasks.length ? "IMPLEMENTADO" : "PENDENTE" });
  }
  add({ kind: "CHECKLIST", name: "Roteiro de implantação (16 passos)", description: `${IMPLANTATION_STEPS.length} passos, ${Math.max(...IMPLANTATION_STEPS.map((s) => s.offsetDays))} dias.`, category: "Implantação", area: "Operação", sourceModule: "Implantação do cliente", sourceType: "impl-steps", sourceId: "padrao", sourceHref: "/clientes", impl: IMPLANTATION_STEPS.length ? "IMPLEMENTADO" : "PENDENTE" });
  const closing = closingTpl.find((c) => c.kind === "FECHAMENTO");
  add({ kind: "CHECKLIST", name: "Checklist de fechamento mensal", description: closing ? "Personalizado na Central." : `Padrão do sistema com ${DEFAULT_CLOSING_ITEMS.length} itens.`, category: "Fechamento", area: "Operação", sourceModule: "Configurações > Checklists", sourceType: "checklist-template", sourceId: closing?.id ?? "fechamento-padrao", sourceHref: "/configuracoes/checklists", impl: "IMPLEMENTADO" });
  for (const c of closingTpl.filter((c) => c.kind !== "FECHAMENTO")) {
    add({ kind: "CHECKLIST", name: `Checklist: ${c.kind}`, category: "Checklists", area: "Operação", sourceModule: "Configurações > Checklists", sourceType: "checklist-template", sourceId: c.id, sourceHref: "/configuracoes/checklists", impl: clip(c.items).length ? "IMPLEMENTADO" : "PARCIAL" });
  }

  // Rotinas
  for (const t of templates) {
    const pend: string[] = [];
    if (t._count.checklistItems === 0) pend.push("Modelo sem checklist.");
    if (!t.procedureId) pend.push("Sem POP vinculado.");
    add({
      kind: "TAREFA_RECORRENTE", name: `Rotina: ${t.name}`, description: clip(t.description) || `Gera a tarefa "${t.title}" (${CATEGORY_LABEL[t.category]}). ${t._count.checklistItems} item(ns) de checklist; usada em ${t._count.recurrences} recorrência(s).`,
      category: CATEGORY_LABEL[t.category], area: CATEGORY_LABEL[t.category], sourceModule: "Rotinas", sourceType: "rotina", sourceId: t.id, sourceHref: `/rotinas/modelos/${t.id}`,
      impl: t._count.checklistItems > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: pend,
    });
  }

  // Processos e POPs
  for (const p of procedures) {
    const pend: string[] = [];
    if (p.status === "RASCUNHO") pend.push("POP em rascunho.");
    if (!p.reviewedAt) pend.push("Sem data de revisão.");
    if (p.content.trim().length < 200) pend.push("Conteúdo curto (menos de 200 caracteres).");
    add({
      kind: "POP", name: `POP: ${p.title}`, description: clip(p.objective) || clip(p.content, 200), category: CATEGORY_LABEL[p.category], area: CATEGORY_LABEL[p.category], sourceModule: "Processos e POPs", sourceType: "pop", sourceId: p.id, sourceHref: `/pops/${p.id}`,
      impl: p.status === "RASCUNHO" || p.content.trim().length < 200 ? "PARCIAL" : !p.reviewedAt ? "PRECISA_REVISAO" : "IMPLEMENTADO", pendencies: pend,
    });
  }

  // Mensagens, e-mails e documentos padrão
  const hidden = new Set(overrides.filter((o) => o.hidden).map((o) => o.key));
  for (const m of SYSTEM_MESSAGES) {
    if (hidden.has(m.id)) continue;
    const o = overrides.find((x) => x.key === m.id);
    add({ kind: "MENSAGEM", name: `CRM: ${m.title.replace(/^\S+\s/, "")}`, description: clip(o?.body ?? m.body, 200), category: m.group, area: "Comercial", sourceModule: "Mensagens do CRM", sourceType: "msg-crm", sourceId: m.id, sourceHref: "/biblioteca?secao=mensagens", impl: "IMPLEMENTADO" });
  }
  for (const m of sharedMsgs) {
    add({ kind: "MENSAGEM", name: `Compartilhada: ${m.title}`, description: clip(m.body, 200), category: "Mensagens compartilhadas", area: "Comercial", sourceModule: "Mensagens do CRM", sourceType: "msg-compartilhada", sourceId: m.id, sourceHref: "/biblioteca?secao=mensagens", impl: m.body.trim() ? "IMPLEMENTADO" : "PARCIAL" });
  }
  for (const a of assets) {
    const kind: Kind = a.kind === "EMAIL" ? "EMAIL" : a.kind === "DOCUMENTO" ? "DOCUMENTO" : "MENSAGEM";
    const empty = !(a.body ?? "").trim() && !a.url;
    add({
      kind, name: `${KINDS[kind]}: ${a.title}`, description: clip(a.body, 200) || (a.url ? "Documento com link." : undefined), category: `Jornada: ${a.stage}`, area: "Operação", sourceModule: "Jornada e padrões", sourceType: "asset", sourceId: a.id, sourceHref: "/biblioteca?secao=jornada",
      impl: empty ? "PARCIAL" : a.taskRefs.length === 0 ? "PRECISA_REVISAO" : "IMPLEMENTADO",
      pendencies: [...(empty ? ["Sem texto nem link."] : []), ...(a.taskRefs.length === 0 ? ["Não aparece em nenhuma tarefa."] : [])],
    });
  }
  for (const m of materials) {
    const kind: Kind = m.url && !m.body ? "LINK" : /contrato|proposta|modelo|planilha/i.test(m.category) ? "MODELO" : "DOCUMENTO";
    add({ kind, name: m.title, description: clip(m.body, 200) || m.url || undefined, category: m.category, area: "Geral", sourceModule: "Materiais e documentos", sourceType: "material", sourceId: m.id, sourceHref: "/biblioteca?secao=materiais", impl: m.body || m.url ? "IMPLEMENTADO" : "PARCIAL", pendencies: m.body || m.url ? [] : ["Sem texto nem link."] });
  }
  // Modelos definidos no sistema (código)
  const [leads, proposals, contracts, vault, nps, marketing, appts, feeds, portalUsers, signLinks, pf, projects, clients, tasks, timeEntries] = counts;
  add({ kind: "MODELO", name: "Modelo de proposta", description: "Proposta com serviços, limites, exclusões, valor e validade (padrão 15 dias).", category: "Comercial", area: "Comercial", sourceModule: "Propostas", sourceType: "modelo-proposta", sourceId: "padrao", sourceHref: "/propostas", impl: proposals > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: proposals > 0 ? [] : ["Nenhuma proposta emitida ainda: funcionamento não comprovado por uso."] });
  add({ kind: "MODELO", name: "Modelo de contrato", description: "Contrato de prestação de serviços com cláusulas editáveis.", category: "Comercial", area: "Jurídico", sourceModule: "Contratos", sourceType: "modelo-contrato", sourceId: "padrao", sourceHref: "/contratos", impl: contracts > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: contracts > 0 ? ["Revisão jurídica não verificada pelo levantamento."] : ["Nenhum contrato emitido ainda.", "Revisão jurídica não verificada."] });
  add({ kind: "MODELO", name: "Modelo de distrato", description: "Distrato com quitação, devolução de acessos e dados.", category: "Comercial", area: "Jurídico", sourceModule: "Contratos", sourceType: "modelo-distrato", sourceId: "padrao", sourceHref: "/contratos", impl: "PARCIAL", pendencies: ["Uso real do distrato não verificado.", "Revisão jurídica não verificada."] });

  // Serviços e produtos
  for (const p of PLAN_PRESETS) {
    add({ kind: "SERVICO", name: `Plano ${p.name}`, description: `${p.services?.length ?? 0} serviços${p.suggestedFee ? `, mensalidade sugerida R$ ${p.suggestedFee}` : ""}. ${clip(p.audience, 120)}`, category: "Planos de BPO", area: "Comercial", sourceModule: "Precificação", sourceType: "plano", sourceId: p.key, sourceHref: "/precificacao", impl: "IMPLEMENTADO" });
  }
  if (pricing) add({ kind: "SERVICO", name: "Planilha de precificação", description: "Custos, margem e preço por plano.", category: "Precificação", area: "Comercial", sourceModule: "Precificação", sourceType: "precificacao", sourceId: pricing.id, sourceHref: "/precificacao", impl: "IMPLEMENTADO" });
  else add({ kind: "SERVICO", name: "Planilha de precificação", description: "Ainda não salva na Central (usa os valores iniciais).", category: "Precificação", area: "Comercial", sourceModule: "Precificação", sourceType: "precificacao", sourceId: "padrao", sourceHref: "/precificacao", impl: "PARCIAL", pendencies: ["Precificação não salva: valores iniciais em uso."] });
  add({ kind: "SERVICO", name: "Consultoria Pessoal (PF)", description: `Jornada de 30 dias com formulário, reuniões e documentos. ${pf} jornada(s) cadastrada(s).`, category: "Serviços", area: "Consultoria PF", sourceModule: "Clientes > ROSAN LIFE", sourceType: "servico-pf", sourceId: "pf", sourceHref: "/rosan-life", impl: pf > 0 ? "IMPLEMENTADO" : "PARCIAL" });

  // Áreas (categorias de trabalho) e estrutura organizacional
  for (const c of TASK_CATEGORIES) {
    const n = templates.filter((t) => t.category === c).length;
    add({ kind: "AREA", name: CATEGORY_LABEL[c], description: `Área de trabalho da operação. ${n} modelo(s) de rotina.`, category: "Áreas de trabalho", area: CATEGORY_LABEL[c], sourceModule: "Tarefas", sourceType: "area", sourceId: c, sourceHref: "/rotinas", impl: n > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: n > 0 ? [] : ["Nenhum modelo de rotina nesta área."] });
  }
  for (const role of ["ADMIN", "GESTOR", "OPERADOR"] as const) {
    const n = users.filter((u) => u.role === role).length;
    add({ kind: "ESTRUTURA_ORG", name: `Perfil: ${ROLE_LABEL[role]}`, description: `${n} pessoa(s) com este perfil.`, category: "Perfis de acesso", area: "Equipe", sourceModule: "Configurações > Equipe", sourceType: "perfil", sourceId: role, sourceHref: "/equipe", impl: n > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: ["Cargos e organograma não estão cadastrados no sistema."] });
  }
  add({ kind: "ESTRUTURA_ORG", name: "Missão, visão e valores", description: culture?.mission ? clip(culture.mission) : "Ainda não preenchida.", category: "Cultura", area: "Equipe", sourceModule: "Missão e valores", sourceType: "cultura", sourceId: "cultura", sourceHref: "/cultura", impl: culture?.mission || culture?.vision ? "IMPLEMENTADO" : "PENDENTE", pendencies: culture?.mission || culture?.vision ? [] : ["Missão, visão e valores não preenchidos."] });

  // Indicadores
  for (const g of GOAL_METRICS) {
    const row = goals.find((x) => x.metric === g.key);
    add({ kind: "INDICADOR", name: g.label, description: row ? `Meta definida: ${Number(row.target)}${g.unit ? " " + g.unit : ""}.` : "Indicador existe, mas sem meta definida.", category: "Metas", area: "Gestão", sourceModule: "Metas", sourceType: "meta", sourceId: g.key, sourceHref: "/metas", impl: row ? "IMPLEMENTADO" : "PARCIAL", pendencies: row ? [] : ["Meta não definida."] });
  }
  add({ kind: "INDICADOR", name: "Saúde do cliente (nota 0 a 100)", description: "Calculada por atrasos, pendências, documentos faltando e pontualidade.", category: "Indicadores", area: "Operação", sourceModule: "Central", sourceType: "indicador", sourceId: "saude", sourceHref: "/central", impl: clients > 0 && tasks > 0 ? "IMPLEMENTADO" : "PARCIAL" });
  add({ kind: "INDICADOR", name: "NPS dos clientes", description: `${nps} resposta(s) registradas.`, category: "Indicadores", area: "Relacionamento", sourceModule: "Clientes", sourceType: "indicador", sourceId: "nps", sourceHref: "/executivo", impl: nps > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: nps > 0 ? [] : ["Nenhuma resposta de NPS registrada."] });
  add({ kind: "INDICADOR", name: "Receita prevista do funil (ponderada)", description: "Valor das propostas ponderado pela probabilidade da etapa.", category: "Indicadores", area: "Comercial", sourceModule: "Painel comercial", sourceType: "indicador", sourceId: "funil", sourceHref: "/comercial", impl: leads > 0 ? "IMPLEMENTADO" : "PARCIAL" });
  add({ kind: "INDICADOR", name: "Rentabilidade por cliente", description: `Horas lançadas contra a mensalidade. ${timeEntries} lançamento(s) de tempo.`, category: "Indicadores", area: "Gestão", sourceModule: "Rentabilidade", sourceType: "indicador", sourceId: "rentabilidade", sourceHref: "/carteira", impl: timeEntries > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: timeEntries > 0 ? [] : ["Nenhum tempo lançado: rentabilidade sem dados."] });
  add({ kind: "INDICADOR", name: "Dashboard mensal do BPO", description: "Pendente de definição.", category: "Indicadores", area: "Gestão", sourceModule: "Central", sourceType: "indicador", sourceId: "dashboard-bpo", impl: "PENDENTE", pendencies: ["Definição do dashboard mensal do BPO ainda não feita."] });

  // Sistemas (módulos) — status pela existência de uso nos dados
  const mod = (id: string, name: string, href: string, n: number, what: string) =>
    add({ kind: "SISTEMA", name, description: `${n} ${what} registrado(s).`, category: "Módulos da Central", area: "Sistemas", sourceModule: name, sourceType: "modulo", sourceId: id, sourceHref: href, impl: n > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: n > 0 ? [] : ["Sem registros: uso não comprovado."] });
  mod("clientes", "Clientes", "/clientes", clients, "cliente(s)");
  mod("tarefas", "Tarefas", "/tarefas", tasks, "tarefa(s)");
  mod("crm", "Funil (CRM)", "/crm", leads, "lead(s)");
  mod("propostas", "Propostas", "/propostas", proposals, "proposta(s)");
  mod("contratos", "Contratos", "/contratos", contracts, "contrato(s)");
  mod("cofre", "Cofre de acessos", "/cofre", vault, "acesso(s) guardado(s)");
  mod("agenda", "Agenda", "/agenda", appts, "compromisso(s)");
  mod("marketing", "Marketing", "/marketing", marketing, "ideia(s)");
  mod("projetos", "Projetos", "/projetos", projects, "projeto(s)");

  // Integrações (variável configurada + uso)
  const env = (k: string) => Boolean(process.env[k]);
  add({ kind: "INTEGRACAO", name: "E-mail (Resend)", description: "Envio de e-mails do sistema: resumo diário, contratos, convites.", category: "Integrações", area: "Sistemas", sourceModule: "Configuração do servidor", sourceType: "integracao", sourceId: "resend", impl: env("RESEND_API_KEY") ? "IMPLEMENTADO" : "PENDENTE", pendencies: env("RESEND_API_KEY") ? ["Entrega real dos e-mails não testada pelo levantamento."] : ["Chave de envio não configurada neste ambiente."] });
  add({ kind: "INTEGRACAO", name: "Google Agenda (importar e assinar)", description: `${feeds} agenda(s) com endereço de assinatura.`, category: "Integrações", area: "Sistemas", sourceModule: "Agenda", sourceType: "integracao", sourceId: "google-agenda", sourceHref: "/agenda", impl: feeds > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: feeds > 0 ? [] : ["Sem uso registrado."] });
  add({ kind: "INTEGRACAO", name: "ROSAN LIFE (app do cliente PF)", description: "Conexão entre a Central e o ROSAN LIFE.", category: "Integrações", area: "Consultoria PF", sourceModule: "ROSAN LIFE", sourceType: "integracao", sourceId: "rosan-life", sourceHref: "/rosan-life", impl: env("ROSAN_LIFE_URL") && env("CENTRAL_API_SECRET") ? "IMPLEMENTADO" : "PENDENTE", pendencies: env("ROSAN_LIFE_URL") && env("CENTRAL_API_SECRET") ? ["Troca de dados não testada pelo levantamento."] : ["Variáveis de conexão ausentes neste ambiente."] });
  add({ kind: "INTEGRACAO", name: "Portal do cliente", description: `${portalUsers} usuário(s) de cliente cadastrados.`, category: "Integrações", area: "Clientes", sourceModule: "Portal do cliente", sourceType: "integracao", sourceId: "portal", impl: portalUsers > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: portalUsers > 0 ? [] : ["Nenhum usuário de cliente cadastrado."] });
  add({ kind: "INTEGRACAO", name: "Assinatura digital de contratos", description: `${signLinks} link(s) de assinatura gerados.`, category: "Integrações", area: "Jurídico", sourceModule: "Contratos", sourceType: "integracao", sourceId: "assinatura", sourceHref: "/contratos", impl: signLinks > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: signLinks > 0 ? [] : ["Nenhuma assinatura gerada ainda."] });
  add({ kind: "INTEGRACAO", name: "Banco de dados (Neon via Vercel)", description: "Banco PostgreSQL da Central.", category: "Integrações", area: "Sistemas", sourceModule: "Servidor", sourceType: "integracao", sourceId: "neon", impl: "IMPLEMENTADO" });

  // Automações (agendamentos)
  const ran = (trigger: string) => lastRuns.filter((r) => r.trigger.toLowerCase().includes(trigger)).length;
  add({ kind: "AUTOMACAO", name: "Geração diária das tarefas recorrentes", description: "Todo dia, 6h (Brasília).", category: "Agendamentos", area: "Operação", sourceModule: "Agendamentos", sourceType: "automacao", sourceId: "gerar-tarefas", sourceHref: "/rotinas", impl: lastRuns.length > 0 ? "IMPLEMENTADO" : "PARCIAL", pendencies: lastRuns.length > 0 ? [] : ["Nenhuma execução nos últimos 7 dias."] });
  add({ kind: "AUTOMACAO", name: "Resumo diário por e-mail", description: "Segunda a sexta, 8h (Brasília).", category: "Agendamentos", area: "Operação", sourceModule: "Agendamentos", sourceType: "automacao", sourceId: "avisos", impl: env("RESEND_API_KEY") ? "PARCIAL" : "PENDENTE", pendencies: ["Execução diária do aviso não registrada no histórico do levantamento.", ...(env("RESEND_API_KEY") ? [] : ["Envio de e-mail não configurado."])] });
  void ran;

  return out;
}

/** Grava o levantamento. Só mexe nas tabelas do inventário; nunca altera os registros originais. */
export async function runSurvey(actor: Actor) {
  assertCan(actor, "templates.manage");
  const org = actor.organizationId;
  const found = await collectInventory(org);
  const now = new Date();
  const existing = await prisma.structureInventoryItem.findMany({ where: { organizationId: org, manual: false } });
  const by = new Map(existing.map((e) => [`${e.sourceType}:${e.sourceId}`, e]));
  let created = 0, updated = 0;
  for (const c of found) {
    const key = `${c.sourceType}:${c.sourceId}`;
    const data = {
      kind: c.kind, name: c.name, description: c.description ?? null, category: c.category ?? null, area: c.area ?? null, sourceModule: c.sourceModule, sourceHref: c.sourceHref ?? null,
      implStatus: c.impl, autoPendencies: c.pendencies.length ? c.pendencies.join("\n") : null, surveyedAt: now,
    };
    const prev = by.get(key);
    if (prev) {
      await prisma.structureInventoryItem.update({ where: { id: prev.id }, data });
      updated++;
    } else {
      await prisma.structureInventoryItem.create({ data: { ...data, organizationId: org, sourceType: c.sourceType, sourceId: c.sourceId } });
      created++;
    }
  }
  // Itens cujo original sumiu: ficam no inventário, marcados para revisão (nada é apagado).
  const dup = await markDuplicates(org);
  await audit(actor, "levantamento", "survey", `Levantamento da Central: ${found.length} itens (${created} novos, ${updated} atualizados).`);
  const keys = new Set(found.map((c) => `${c.sourceType}:${c.sourceId}`));
  let missing = 0;
  for (const e of existing) {
    if (!keys.has(`${e.sourceType}:${e.sourceId}`)) {
      await prisma.structureInventoryItem.update({ where: { id: e.id }, data: { implStatus: "PRECISA_REVISAO", autoPendencies: "O registro original não foi encontrado neste levantamento.", surveyedAt: e.surveyedAt } });
      missing++;
    }
  }
  return { created, updated, missing, duplicates: dup, total: found.length };
}

/** Duplicidade = mesmo nome normalizado em itens de origens diferentes dentro do mesmo grupo (mensagem/e-mail, documento/modelo/link, etc.). */
async function markDuplicates(org: string) {
  const items = await prisma.structureInventoryItem.findMany({ where: { organizationId: org }, orderBy: { createdAt: "asc" } });
  const group = (k: string) => (k === "EMAIL" || k === "MENSAGEM" ? "msg" : k === "DOCUMENTO" || k === "MODELO" || k === "LINK" ? "doc" : k);
  const seen = new Map<string, string>();
  let n = 0;
  for (const i of items) {
    const key = `${group(i.kind)}:${normalizeName(i.name.replace(/^[^:]+:\s*/, ""))}`;
    const first = seen.get(key);
    if (!first) { seen.set(key, i.id); if (i.duplicateOfId) await prisma.structureInventoryItem.update({ where: { id: i.id }, data: { duplicateOfId: null, ...(i.implStatus === "DUPLICADO" ? { implStatus: "PRECISA_REVISAO" } : {}) } }); continue; }
    n++;
    if (!i.manual && (i.duplicateOfId !== first || i.implStatus !== "DUPLICADO")) await prisma.structureInventoryItem.update({ where: { id: i.id }, data: { duplicateOfId: first, implStatus: "DUPLICADO" } });
  }
  return n;
}

export interface InventoryFilters { kinds?: Kind[] | "all" | "improvements"; q?: string; impl?: string; validation?: string; area?: string; kind?: string }

export async function listInventory(actor: Actor, f: InventoryFilters = {}) {
  assertCan(actor, "templates.manage");
  const where: Record<string, unknown> = { organizationId: actor.organizationId };
  if (Array.isArray(f.kinds)) where.kind = { in: f.kinds };
  if (f.kinds === "improvements") where.OR = [{ kind: "MELHORIA" }, { suggestions: { not: null } }, { implStatus: { in: ["PRECISA_REVISAO", "PARCIAL", "PENDENTE", "DUPLICADO"] } }, { validation: "NECESSITA_AJUSTES" }];
  if (f.kind && f.kind in KINDS) where.kind = f.kind;
  if (f.impl && f.impl in IMPL_STATUS) where.implStatus = f.impl;
  if (f.validation && f.validation in VALIDATION) where.validation = f.validation;
  if (f.area) where.area = f.area;
  if (f.q?.trim()) {
    const and = [{ OR: [{ name: { contains: f.q.trim(), mode: "insensitive" } }, { description: { contains: f.q.trim(), mode: "insensitive" } }, { sourceModule: { contains: f.q.trim(), mode: "insensitive" } }] }];
    where.AND = and;
  }
  return prisma.structureInventoryItem.findMany({ where, orderBy: [{ kind: "asc" }, { name: "asc" }], take: 1000 });
}

export async function inventorySummary(actor: Actor) {
  assertCan(actor, "templates.manage");
  const items = await prisma.structureInventoryItem.findMany({ where: { organizationId: actor.organizationId }, select: { kind: true, area: true, implStatus: true, validation: true, surveyedAt: true } });
  const c = (f: (i: (typeof items)[number]) => boolean) => items.filter(f).length;
  return {
    total: items.length,
    areas: new Set(items.map((i) => i.area).filter(Boolean)).size,
    processos: c((i) => i.kind === "PROCESSO"), pops: c((i) => i.kind === "POP"), jornadas: c((i) => i.kind === "JORNADA"),
    documentos: c((i) => ["DOCUMENTO", "MODELO", "LINK"].includes(i.kind)),
    implementados: c((i) => i.implStatus === "IMPLEMENTADO"), parciais: c((i) => i.implStatus === "PARCIAL"), pendentes: c((i) => i.implStatus === "PENDENTE"),
    revisao: c((i) => i.implStatus === "PRECISA_REVISAO"), duplicados: c((i) => i.implStatus === "DUPLICADO"),
    aguardando: c((i) => i.validation === "AGUARDANDO_VALIDACAO"), aprovados: c((i) => i.validation === "APROVADO"), ajustes: c((i) => i.validation === "NECESSITA_AJUSTES"), reprovados: c((i) => i.validation === "REPROVADO"),
    surveyedAt: items.reduce<Date | null>((m, i) => (i.surveyedAt && (!m || i.surveyedAt > m) ? i.surveyedAt : m), null),
    byKind: Object.fromEntries(Object.keys(KINDS).map((k) => [k, c((i) => i.kind === k)])),
  };
}

export async function getInventoryItem(actor: Actor, id: string) {
  assertCan(actor, "templates.manage");
  const item = await prisma.structureInventoryItem.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!item) return null;
  const links = await prisma.structureInventoryLink.findMany({ where: { organizationId: actor.organizationId, OR: [{ fromId: id }, { toId: id }] } });
  const otherIds = links.map((l) => (l.fromId === id ? l.toId : l.fromId));
  const related = await prisma.structureInventoryItem.findMany({ where: { id: { in: otherIds } }, select: { id: true, name: true, kind: true } });
  const dupOf = item.duplicateOfId ? await prisma.structureInventoryItem.findFirst({ where: { id: item.duplicateOfId }, select: { id: true, name: true } }) : null;
  return { item, related, dupOf };
}

const text = (max: number) => (v: unknown) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

export async function reviewInventoryItem(actor: Actor, id: string, raw: Record<string, unknown>) {
  assertCan(actor, "templates.manage");
  const cur = await prisma.structureInventoryItem.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!cur) throw new ValidationError("Item não encontrado.");
  const data: Record<string, unknown> = {};
  if (raw.validation !== undefined) {
    if (!(String(raw.validation) in VALIDATION)) throw new ValidationError("Status de validação inválido.");
    data.validation = String(raw.validation) as Validation;
  }
  if (raw.pendencies !== undefined) data.pendencies = text(2000)(raw.pendencies);
  if (raw.suggestions !== undefined) data.suggestions = text(2000)(raw.suggestions);
  if (raw.notes !== undefined) data.notes = text(2000)(raw.notes);
  if (raw.needsCentralize !== undefined) data.needsCentralize = raw.needsCentralize === true || raw.needsCentralize === "on" || raw.needsCentralize === "true";
  if (raw.decision !== undefined) {
    const d = String(raw.decision);
    if (d && !(d in DECISIONS)) throw new ValidationError("Decisão inválida.");
    data.decision = d || null;
  }
  if (raw.implStatus !== undefined && cur.manual) {
    if (!(String(raw.implStatus) in IMPL_STATUS)) throw new ValidationError("Status inválido.");
    data.implStatus = String(raw.implStatus);
  }
  await prisma.structureInventoryItem.update({ where: { id }, data });
  const label = data.validation ? VALIDATION[data.validation as Validation] : "Observações atualizadas";
  await audit(actor, id, "review", `${cur.name}: ${label}.`);
}

export async function createManualItem(actor: Actor, raw: Record<string, unknown>) {
  assertCan(actor, "templates.manage");
  const kind = String(raw.kind ?? "");
  if (!(kind in KINDS)) throw new ValidationError("Escolha o tipo do item.");
  const name = String(raw.name ?? "").trim();
  if (name.length < 3 || name.length > 200) throw new ValidationError("Informe o nome (3 a 200 caracteres).");
  const href = String(raw.sourceHref ?? "").trim();
  if (href && !/^(https?:\/\/|\/)/i.test(href)) throw new ValidationError("O link deve começar com http://, https:// ou /.");
  const impl = String(raw.implStatus ?? "PENDENTE");
  const created = await prisma.structureInventoryItem.create({
    data: {
      organizationId: actor.organizationId, kind, name, description: text(2000)(raw.description), category: text(120)(raw.category), area: text(120)(raw.area), sourceModule: "Cadastro manual",
      sourceHref: href || null, implStatus: impl in IMPL_STATUS ? impl : "PENDENTE", suggestions: text(2000)(raw.suggestions), manual: true,
    },
  });
  await audit(actor, created.id, "create", `Item cadastrado: ${name}.`);
  return created;
}

export async function deleteManualItem(actor: Actor, id: string) {
  assertCan(actor, "templates.manage");
  const item = await prisma.structureInventoryItem.findFirst({ where: { id, organizationId: actor.organizationId } });
  if (!item) return;
  if (!item.manual) throw new ValidationError("Só itens cadastrados à mão podem ser removidos. Os levantados da Central permanecem no inventário.");
  await prisma.structureInventoryLink.deleteMany({ where: { organizationId: actor.organizationId, OR: [{ fromId: id }, { toId: id }] } });
  await prisma.structureInventoryItem.delete({ where: { id } });
}

export async function linkItems(actor: Actor, fromId: string, toId: string, on: boolean) {
  assertCan(actor, "templates.manage");
  if (fromId === toId) throw new ValidationError("Escolha outro item.");
  const n = await prisma.structureInventoryItem.count({ where: { organizationId: actor.organizationId, id: { in: [fromId, toId] } } });
  if (n !== 2) throw new ValidationError("Item não encontrado.");
  const [a, b] = fromId < toId ? [fromId, toId] : [toId, fromId];
  if (on) await prisma.structureInventoryLink.upsert({ where: { fromId_toId: { fromId: a, toId: b } }, create: { organizationId: actor.organizationId, fromId: a, toId: b }, update: {} });
  else await prisma.structureInventoryLink.deleteMany({ where: { organizationId: actor.organizationId, fromId: a, toId: b } });
}

export async function linkCandidates(actor: Actor, excludeId: string) {
  assertCan(actor, "templates.manage");
  return prisma.structureInventoryItem.findMany({ where: { organizationId: actor.organizationId, id: { not: excludeId } }, select: { id: true, name: true, kind: true }, orderBy: { name: "asc" }, take: 500 });
}

/** Lê o conteúdo original no momento da consulta (não fica copiado no inventário). */
export async function originalPreview(actor: Actor, item: { sourceType: string | null; sourceId: string | null }): Promise<string | null> {
  assertCan(actor, "templates.manage");
  const org = actor.organizationId;
  const { sourceType: t, sourceId: id } = item;
  if (!t || !id) return null;
  if (t === "pop") return (await prisma.procedure.findFirst({ where: { id, organizationId: org } }))?.content.slice(0, 6000) ?? null;
  if (t === "asset") { const a = await prisma.journeyAsset.findFirst({ where: { id, organizationId: org } }); return a ? [a.subject ? `Assunto: ${a.subject}` : "", a.body ?? "", a.url ?? ""].filter(Boolean).join("\n\n") : null; }
  if (t === "material") { const m = await prisma.material.findFirst({ where: { id, organizationId: org } }); return m ? [m.body ?? "", m.url ?? ""].filter(Boolean).join("\n\n") : null; }
  if (t === "msg-compartilhada") return (await prisma.messageTemplate.findFirst({ where: { id, organizationId: org } }))?.body ?? null;
  if (t === "msg-crm") { const o = await prisma.systemMessageOverride.findFirst({ where: { organizationId: org, key: id } }); return o?.body ?? SYSTEM_MESSAGES.find((m) => m.id === id)?.body ?? null; }
  if (t === "rotina") {
    const r = await prisma.routineTemplate.findFirst({ where: { id, organizationId: org }, include: { checklistItems: { orderBy: { position: "asc" } } } });
    return r ? [r.description ?? "", ...r.checklistItems.map((c) => `☐ ${c.label}`)].filter(Boolean).join("\n") : null;
  }
  if (t === "esteira") {
    const e = (await listEsteirasFor(org)).find((x) => x.slug === id);
    return e ? e.stages.map((s) => `${s.name}\n${s.tasks.map((k) => `  - dia ${k.day}: ${k.title} (${k.items.length} itens de checklist)`).join("\n")}`).join("\n\n") : null;
  }
  if (t === "cultura") { const c = await prisma.companyCulture.findFirst({ where: { organizationId: org } }); return c ? [c.mission, c.vision].filter(Boolean).join("\n\n") : null; }
  return null;
}


/* ----------------------------------------------------------- Visão por área */
export interface AreaCard { name: string; slug: string; total: number; processes: number; docs: number; implemented: number; approved: number; pct: number; level: "ESTRUTURADA" | "EM_ESTRUTURACAO" | "INICIAL" }

export const AREA_LEVEL_LABEL = { ESTRUTURADA: "Estruturada", EM_ESTRUTURACAO: "Em estruturação", INICIAL: "Inicial" } as const;

export async function areaCards(actor: Actor): Promise<AreaCard[]> {
  assertCan(actor, "templates.manage");
  const items = await prisma.structureInventoryItem.findMany({ where: { organizationId: actor.organizationId, area: { not: null } }, select: { area: true, kind: true, implStatus: true, validation: true } });
  const map = new Map<string, typeof items>();
  for (const i of items) map.set(i.area!, [...(map.get(i.area!) ?? []), i]);
  return [...map.entries()].map(([name, list]) => {
    const implemented = list.filter((i) => i.implStatus === "IMPLEMENTADO").length;
    const pct = list.length ? Math.round((implemented / list.length) * 100) : 0;
    return {
      name, slug: encodeURIComponent(name), total: list.length,
      processes: list.filter((i) => i.kind === "POP" || i.kind === "PROCESSO").length,
      docs: list.filter((i) => ["DOCUMENTO", "MODELO", "LINK", "EMAIL", "MENSAGEM"].includes(i.kind)).length,
      implemented, approved: list.filter((i) => i.validation === "APROVADO").length, pct,
      level: pct >= 80 ? "ESTRUTURADA" as const : pct >= 40 ? "EM_ESTRUTURACAO" as const : "INICIAL" as const,
    };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export async function recentActivity(actor: Actor, take = 8) {
  assertCan(actor, "templates.manage");
  return prisma.auditEvent.findMany({ where: { organizationId: actor.organizationId, entityType: "StructureInventory" }, orderBy: { createdAt: "desc" }, take, include: { actor: { select: { name: true } } } });
}

/* ------------------------------------------------------- Processos e POPs */
export interface ProcessRow { id: string; kind: string; name: string; description: string | null; area: string | null; category: string | null; implStatus: string; validation: string; steps: number; checks: number; published: string | null; sourceId: string | null }

function popStats(content: string) {
  const blocks = parsePop(normalizePop(content));
  return { steps: blocks.filter((b): b is Extract<PopBlock, { type: "steps" }> => b.type === "steps").reduce((n, b) => n + b.items.length, 0), checks: blocks.filter((b): b is Extract<PopBlock, { type: "checks" }> => b.type === "checks").reduce((n, b) => n + b.items.length, 0) };
}

export async function listProcesses(actor: Actor, f: { q?: string; area?: string; category?: string; impl?: string; validation?: string } = {}): Promise<ProcessRow[]> {
  assertCan(actor, "templates.manage");
  const items = await listInventory(actor, { kinds: ["POP", "PROCESSO"], q: f.q, area: f.area, impl: f.impl, validation: f.validation });
  const pops = await prisma.procedure.findMany({ where: { organizationId: actor.organizationId, id: { in: items.filter((i) => i.sourceType === "pop").map((i) => i.sourceId!) } }, select: { id: true, content: true, status: true } });
  const by = new Map(pops.map((p) => [p.id, p]));
  return items.filter((i) => !f.category || i.category === f.category).map((i) => {
    const p = i.sourceId ? by.get(i.sourceId) : undefined;
    const st = p ? popStats(p.content) : { steps: 0, checks: 0 };
    return { id: i.id, kind: i.kind, name: i.name.replace(/^POP:\s*/, ""), description: i.description, area: i.area, category: i.category, implStatus: i.implStatus, validation: i.validation, steps: st.steps, checks: st.checks, published: p ? p.status : null, sourceId: i.sourceId };
  });
}

export async function processDetail(actor: Actor, itemId: string) {
  assertCan(actor, "templates.manage");
  const org = actor.organizationId;
  const data = await getInventoryItem(actor, itemId);
  if (!data) return null;
  const { item, related, dupOf } = data;
  const proc = item.sourceType === "pop" && item.sourceId
    ? await prisma.procedure.findFirst({ where: { id: item.sourceId, organizationId: org }, include: { templates: { where: { archivedAt: null }, select: { id: true, name: true, frequency: true } } } })
    : null;
  const blocks = proc ? parsePop(normalizePop(proc.content)) : [];
  const pick = <T extends PopBlock["type"]>(t: T) => blocks.filter((b): b is Extract<PopBlock, { type: T }> => b.type === t);
  const callouts = pick("callout");
  const history = proc
    ? await prisma.auditEvent.findMany({ where: { organizationId: org, entityType: "Procedure", entityId: proc.id }, orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { name: true } } } })
    : [];
  return {
    item, proc, related, dupOf, history,
    steps: pick("steps").flatMap((b) => b.items),
    checks: pick("checks").flatMap((b) => b.items),
    rules: callouts.filter((c) => c.tone === "regra" || c.tone === "info"),
    results: callouts.filter((c) => c.tone === "resultado"),
    exceptions: callouts.filter((c) => c.tone === "aviso" || c.tone === "dica"),
    content: proc ? normalizePop(proc.content) : null,
  };
}

/** Itens que pedem ação da Roberta, do mais urgente ao menos. */
export async function attentionItems(actor: Actor, take = 6) {
  assertCan(actor, "templates.manage");
  const items = await prisma.structureInventoryItem.findMany({
    where: { organizationId: actor.organizationId, OR: [{ validation: { in: ["NECESSITA_AJUSTES", "REPROVADO"] } }, { implStatus: { in: ["PRECISA_REVISAO", "DUPLICADO"] } }] },
    select: { id: true, name: true, kind: true, area: true, implStatus: true, validation: true, autoPendencies: true, pendencies: true },
    orderBy: { updatedAt: "desc" }, take: 60,
  });
  const rank = (i: (typeof items)[number]) => (i.validation === "REPROVADO" ? 0 : i.validation === "NECESSITA_AJUSTES" ? 1 : i.implStatus === "DUPLICADO" ? 2 : 3);
  return items.sort((a, b) => rank(a) - rank(b)).slice(0, take);
}

/* -------------------------------------------------------------- Busca global */
export async function searchStructure(actor: Actor, q: string) {
  assertCan(actor, "templates.manage");
  const term = q.trim();
  if (term.length < 2) return { items: [], pops: [] };
  const [items, pops] = await Promise.all([
    listInventory(actor, { kinds: "all", q: term }),
    prisma.procedure.findMany({ where: { organizationId: actor.organizationId, clientId: null, status: { not: "ARQUIVADO" }, content: { contains: term, mode: "insensitive" } }, select: { id: true, title: true }, take: 10 }),
  ]);
  const inv = pops.length ? await prisma.structureInventoryItem.findMany({ where: { organizationId: actor.organizationId, sourceType: "pop", sourceId: { in: pops.map((p) => p.id) } }, select: { id: true, name: true, sourceId: true } }) : [];
  return { items: items.slice(0, 40), pops: inv };
}
