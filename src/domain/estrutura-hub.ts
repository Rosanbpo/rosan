/** Áreas do menu "Estrutura Rosan": cada uma reúne telas e itens do mapa de validação. */
export interface HubArea {
  id: string;
  emoji: string;
  title: string;
  desc: string;
  tone: "rose" | "lav" | "yel" | "sage" | "sky" | "sand";
  /** Áreas do mapa de validação (structureOverview) que entram neste cartão. */
  mapIds: string[];
  links: Array<{ label: string; href: string }>;
}

export const HUB_AREAS: HubArea[] = [
  {
    id: "jornada", emoji: "🧭", title: "Jornada do cliente", tone: "lav", mapIds: ["jornada", "bpo-entrada"],
    desc: "Da primeira conversa ao encerramento: etapas, tarefas, prazos e checklists, e a entrada do cliente.",
    links: [{ label: "Esteiras, tarefas e checklists", href: "/esteiras" }, { label: "Jornada com textos padrão", href: "/biblioteca?secao=jornada" }, { label: "Rotinas automáticas", href: "/rotinas" }, { label: "Checklist de fechamento", href: "/configuracoes/checklists" }],
  },
  {
    id: "textos", emoji: "💬", title: "Mensagens e documentos padrão", tone: "sky", mapIds: ["padroes"],
    desc: "Os textos prontos de cada etapa e do CRM, e os materiais com link (slides, modelos, planilhas).",
    links: [{ label: "Padrões da jornada", href: "/biblioteca?secao=jornada" }, { label: "Mensagens do CRM", href: "/biblioteca?secao=mensagens" }, { label: "Materiais e documentos", href: "/biblioteca?secao=materiais" }],
  },
  {
    id: "comercial-hub", emoji: "💼", title: "Comercial e apresentação", tone: "rose", mapIds: ["comercial", "bpo-comercial"],
    desc: "Slides, funil, proposta, contrato, planos e precificação, regras comerciais e o que sustenta a venda.",
    links: [{ label: "Funil", href: "/crm" }, { label: "Propostas", href: "/propostas" }, { label: "Contratos", href: "/contratos" }, { label: "Precificação e planos", href: "/precificacao" }, { label: "Marketing", href: "/marketing" }],
  },
  {
    id: "operacao", emoji: "⚙️", title: "Operação e qualidade", tone: "sage", mapIds: ["pops", "bpo-operacao"],
    desc: "Processos (POPs), padrões de entrega, controles, prazos de resposta e plano de contingência.",
    links: [{ label: "Processos e POPs", href: "/pops" }, { label: "Cofre de acessos", href: "/cofre" }, { label: "Rentabilidade e horas", href: "/carteira" }],
  },
  {
    id: "juridico", emoji: "⚖️", title: "Jurídico e proteção de dados", tone: "sand", mapIds: ["bpo-juridico"],
    desc: "Contratos, distrato, confidencialidade, LGPD, seguro e backup.",
    links: [{ label: "Contratos e distratos", href: "/contratos" }],
  },
  {
    id: "relacionamento", emoji: "🤝", title: "Relacionamento e retenção", tone: "yel", mapIds: ["bpo-relacionamento"],
    desc: "Régua de relacionamento, satisfação (NPS), saídas e crescimento da carteira.",
    links: [{ label: "Saídas de clientes", href: "/churn" }, { label: "Central de clientes", href: "/central" }],
  },
  {
    id: "gestao", emoji: "📈", title: "Gestão da Rosan", tone: "lav", mapIds: ["bpo-gestao"],
    desc: "Indicadores, metas, financeiro da própria empresa, cargos e rituais de gestão.",
    links: [{ label: "Visão executiva", href: "/executivo" }, { label: "Metas", href: "/metas" }, { label: "Simulador", href: "/simulador" }],
  },
  {
    id: "equipe-hub", emoji: "🎓", title: "Equipe e cultura", tone: "sky", mapIds: ["equipe"],
    desc: "Missão, visão e valores, trilha de treinamento e quem vê o quê.",
    links: [{ label: "Missão e valores", href: "/cultura" }, { label: "Trilha de conhecimento", href: "/biblioteca?secao=trilha" }, { label: "Quem vê o quê", href: "/biblioteca?secao=acessos" }],
  },
];
