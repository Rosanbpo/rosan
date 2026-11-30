/**
 * O que um escritório de BPO financeiro costuma ter. Cada item começa "Pendente":
 * a administradora marca o que já tem (Validado) e o que precisa criar ou ajustar.
 */
export interface BpoGroup { id: string; emoji: string; title: string; hint: string; items: Array<{ key: string; title: string; href?: string }> }

export const BPO_MUST_HAVE: BpoGroup[] = [
  {
    id: "bpo-comercial", emoji: "🤝", title: "Venda e apresentação", hint: "O que sustenta a conversa comercial.",
    items: [
      { key: "portfolio", title: "Portfólio de serviços com o que está e o que não está incluído" },
      { key: "cases", title: "Casos de sucesso e depoimentos de clientes" },
      { key: "objecoes", title: "Respostas às objeções mais comuns (preço, já tenho contador, não é o momento)", href: "/biblioteca?secao=mensagens" },
      { key: "desconto", title: "Política de desconto e de reajuste definida" },
      { key: "indicacao", title: "Programa de indicação e parceria com contadores" },
      { key: "site", title: "Site e perfil profissional com a proposta de valor clara" },
    ],
  },
  {
    id: "bpo-entrada", emoji: "🚪", title: "Entrada do cliente", hint: "Do contrato assinado à rotina rodando.",
    items: [
      { key: "boas-vindas", title: "Manual ou guia de boas-vindas para o cliente" },
      { key: "form-onboarding", title: "Formulário de levantamento de informações do cliente (onboarding)" },
      { key: "procuracao", title: "Modelo de autorização/procuração para acesso bancário e a sistemas" },
      { key: "acessos", title: "Processo seguro de coleta e guarda de acessos", href: "/cofre" },
      { key: "calendario", title: "Calendário financeiro e fiscal por cliente (vencimentos, guias, fechamento)" },
      { key: "plano-30", title: "Plano dos primeiros 30 dias apresentado ao cliente", href: "/esteiras" },
    ],
  },
  {
    id: "bpo-operacao", emoji: "⚙️", title: "Operação e qualidade", hint: "O que garante entrega consistente e sem erro.",
    items: [
      { key: "alcada", title: "Política de aprovação de pagamentos (quem aprova, até quanto)" },
      { key: "revisao", title: "Dupla conferência (quatro olhos) nas rotinas críticas" },
      { key: "raci", title: "Quem faz o quê: responsabilidades da Rosan e do cliente por rotina" },
      { key: "sla", title: "Prazos de resposta e entrega (SLA) combinados com o cliente" },
      { key: "erros", title: "Registro e tratamento de erros e reclamações", href: "/pops" },
      { key: "capacidade", title: "Controle de horas por cliente e capacidade da equipe", href: "/carteira" },
      { key: "contingencia", title: "Plano de contingência (ausência, falha de sistema, perda de acesso)" },
      { key: "padrao-relatorio", title: "Modelo padrão de relatório mensal e de reunião de resultados" },
    ],
  },
  {
    id: "bpo-juridico", emoji: "⚖️", title: "Jurídico e proteção de dados", hint: "Segurança para a Rosan e para o cliente.",
    items: [
      { key: "lgpd", title: "Política de privacidade e registro de tratamento de dados (LGPD)" },
      { key: "nda", title: "Termo de confidencialidade para a equipe e prestadores" },
      { key: "aditivo", title: "Modelo de aditivo de escopo e de reajuste" },
      { key: "distrato", title: "Modelo de distrato revisado", href: "/contratos" },
      { key: "seguro", title: "Seguro de responsabilidade civil profissional" },
      { key: "backup", title: "Rotina de backup e retenção dos documentos do cliente" },
    ],
  },
  {
    id: "bpo-relacionamento", emoji: "💬", title: "Relacionamento e retenção", hint: "Para o cliente ficar e indicar.",
    items: [
      { key: "regua", title: "Régua de relacionamento (check-ins, reuniões, aniversário do contrato)" },
      { key: "nps", title: "Pesquisa de satisfação (NPS) com rotina e plano de ação" },
      { key: "saida", title: "Entrevista de saída e motivos de cancelamento registrados", href: "/churn" },
      { key: "upsell", title: "Critérios para oferecer plano maior ou serviço extra" },
    ],
  },
  {
    id: "bpo-gestao", emoji: "📈", title: "Gestão da própria Rosan", hint: "O BPO também precisa do seu financeiro organizado.",
    items: [
      { key: "dre-rosan", title: "DRE e fluxo de caixa da própria Rosan todo mês" },
      { key: "indicadores", title: "Indicadores: receita recorrente, churn, margem por cliente, ticket médio" },
      { key: "metas", title: "Metas comerciais e operacionais acompanhadas", href: "/metas" },
      { key: "cargos", title: "Descrição de cargos, processo de contratação e teste prático" },
      { key: "trilha", title: "Trilha de treinamento da equipe nova", href: "/biblioteca?secao=trilha" },
      { key: "organograma", title: "Organograma e rituais de gestão (reunião semanal, revisão mensal)" },
    ],
  },
];
