/** Inventário da Estrutura da Rosan: tipos, status e submenus. */
export const KINDS = {
  AREA: "Área", ESTRUTURA_ORG: "Estrutura organizacional", SERVICO: "Serviço ou produto", PROCESSO: "Processo", POP: "POP", JORNADA: "Jornada",
  DOCUMENTO: "Documento", MODELO: "Modelo", LINK: "Link", MENSAGEM: "Mensagem", EMAIL: "E-mail", PRAZO: "Prazo e SLA", CHECKLIST: "Checklist",
  TAREFA_RECORRENTE: "Tarefa recorrente", INDICADOR: "Indicador", AUTOMACAO: "Automação", SISTEMA: "Sistema ou ferramenta", INTEGRACAO: "Integração", MELHORIA: "Melhoria",
} as const;
export type Kind = keyof typeof KINDS;

export const IMPL_STATUS = {
  IMPLEMENTADO: "Implementado", PARCIAL: "Parcial", VISUAL: "Visual", PENDENTE: "Pendente", PRECISA_REVISAO: "Precisa de revisão", DUPLICADO: "Duplicado",
} as const;
export type ImplStatus = keyof typeof IMPL_STATUS;

export const VALIDATION = {
  AGUARDANDO_VALIDACAO: "Aguardando validação", APROVADO: "Aprovado", NECESSITA_AJUSTES: "Necessita ajustes", REPROVADO: "Reprovado",
} as const;
export type Validation = keyof typeof VALIDATION;

export const DECISIONS = { APROVEITAR: "Aproveitar", CORRIGIR: "Corrigir", SUBSTITUIR: "Substituir" } as const;

export interface Section { slug: string; label: string; desc: string; kinds: Kind[] | "all" | "improvements" }

/** Submenus da Estrutura (o primeiro, Visão geral, fica na raiz). */
export const SECTIONS: Section[] = [
  { slug: "", label: "Visão geral", desc: "Retrato de tudo o que existe na Rosan e do andamento da validação.", kinds: "all" },
  { slug: "organizacao", label: "Estrutura organizacional", desc: "Perfis, papéis e como a equipe se organiza.", kinds: ["ESTRUTURA_ORG"] },
  { slug: "areas", label: "Áreas e departamentos", desc: "Áreas de trabalho da operação e da empresa.", kinds: ["AREA"] },
  { slug: "servicos", label: "Serviços e produtos", desc: "O que a Rosan vende: serviços, planos e escopo.", kinds: ["SERVICO"] },
  { slug: "processos", label: "Processos e POPs", desc: "Passo a passo de como a Rosan trabalha.", kinds: ["PROCESSO", "POP"] },
  { slug: "jornadas", label: "Jornadas de clientes", desc: "Esteiras do primeiro contato ao encerramento.", kinds: ["JORNADA"] },
  { slug: "documentos", label: "Documentos e modelos", desc: "Contratos, propostas, modelos, planilhas e links.", kinds: ["DOCUMENTO", "MODELO", "LINK"] },
  { slug: "mensagens", label: "Mensagens e e-mails padrão", desc: "Textos prontos de cada etapa e do CRM.", kinds: ["MENSAGEM", "EMAIL"] },
  { slug: "prazos", label: "Prazos e SLA", desc: "Prazos das jornadas e regras de entrega, cobrança e renovação.", kinds: ["PRAZO"] },
  { slug: "checklists", label: "Checklists", desc: "Listas de conferência da operação.", kinds: ["CHECKLIST"] },
  { slug: "rotinas", label: "Rotinas e tarefas", desc: "Modelos de tarefas recorrentes e automações que as geram.", kinds: ["TAREFA_RECORRENTE", "AUTOMACAO"] },
  { slug: "indicadores", label: "Indicadores e metas", desc: "O que a Rosan mede e as metas definidas.", kinds: ["INDICADOR"] },
  { slug: "sistemas", label: "Sistemas e ferramentas", desc: "Módulos da Central e ferramentas usadas.", kinds: ["SISTEMA"] },
  { slug: "integracoes", label: "Integrações", desc: "Conexões com outros serviços.", kinds: ["INTEGRACAO"] },
  { slug: "auditoria", label: "Auditoria e validação", desc: "Fila de tudo o que precisa ser validado.", kinds: "all" },
  { slug: "melhorias", label: "Melhorias e atualizações", desc: "Sugestões, pendências e itens que precisam de revisão.", kinds: "improvements" },
];

export function sectionOf(slug: string): Section | undefined {
  return SECTIONS.find((s) => s.slug === slug);
}

/** Nome sem acento, em minúsculas e sem pontuação, para achar duplicidades. */
export function normalizeName(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
