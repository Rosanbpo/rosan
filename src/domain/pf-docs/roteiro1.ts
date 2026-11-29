import type { DocTemplate, TableColumn } from "../pf-docs";

const pendencias: TableColumn[] = [
  { key: "atividade", label: "Atividade" },
  { key: "prazo", label: "Prazo", input: "date" },
  {
    key: "status",
    label: "Status",
    input: "select",
    options: ["Pendente", "Em andamento", "Concluída"],
  },
];

/** Roteiro da Primeira Reunião — Diagnóstico Financeiro Pessoal (documento interno da gestora). */
export const ROTEIRO_1: DocTemplate = {
  kind: "ROTEIRO_1",
  title: "Roteiro da Primeira Reunião",
  subtitle: "Diagnóstico Financeiro Pessoal · Documento interno da gestora",
  statuses: [
    { key: "EM_ELABORACAO", label: "Em andamento" },
    { key: "CONCLUIDO", label: "Concluído" },
  ],
  sections: [
    {
      id: "cab",
      title: "Identificação",
      blocks: [
        { t: "field", id: "cliente", label: "Cliente", readOnly: true },
        { t: "field", id: "data", label: "Data da reunião", input: "date" },
        { t: "field", id: "horario", label: "Horário", input: "time" },
        { t: "field", id: "inicio", label: "Consultoria iniciada em", input: "date" },
      ],
    },
    {
      id: "e1",
      title: "Etapa 1 — Acolhimento e contextualização",
      blocks: [
        {
          t: "note",
          text: "Objetivo: compreender o momento atual da cliente e alinhar as expectativas para os próximos 30 dias.",
        },
        {
          t: "list",
          title: "Perguntas orientadoras",
          ordered: true,
          items: [
            "Como você está se sentindo em relação à sua vida financeira hoje?",
            "O que mais tem preocupado você?",
            "O que fez você decidir buscar ajuda neste momento?",
            "Se pudéssemos resolver uma questão financeira primeiro, qual seria?",
            "O que você espera conseguir ao final da consultoria?",
          ],
        },
        { t: "refs", ids: ["q32", "q33", "q34", "q27"], title: "O que a cliente já respondeu no formulário" },
        { t: "text", id: "e1_notas", label: "Anotações da gestora", rows: 5 },
        { t: "text", id: "e1_preocupacao", label: "Principal preocupação identificada", origin: true },
        { t: "text", id: "e1_prioridade", label: "Prioridade declarada pela cliente", origin: true },
      ],
    },
    {
      id: "e2",
      title: "Etapa 2 — Levantamento da renda",
      blocks: [
        {
          t: "note",
          text: "Objetivo: identificar todas as fontes de renda e compreender a disponibilidade financeira mensal.",
        },
        { t: "refs", ids: ["q9", "q10", "q11", "q12", "q13"], title: "O que a cliente já respondeu no formulário" },
        {
          t: "table",
          id: "e2_renda",
          origin: true,
          minRows: 3,
          columns: [
            { key: "fonte", label: "Fonte de renda" },
            { key: "valor", label: "Valor", input: "money" },
            { key: "freq", label: "Frequência" },
            { key: "data", label: "Data de recebimento" },
          ],
        },
        {
          t: "list",
          title: "Perguntas complementares",
          items: [
            "A renda é fixa ou variável?",
            "Existem meses em que recebe menos?",
            "Há comissões, bônus ou rendas extras?",
            "A cliente recebe em datas diferentes ao longo do mês?",
            "Existe renda compartilhada com outra pessoa?",
          ],
        },
        { t: "field", id: "e2_considerada", label: "Renda mensal considerada no planejamento", input: "money", origin: true },
        { t: "text", id: "e2_obs", label: "Observações" },
      ],
    },
    {
      id: "e3",
      title: "Etapa 3 — Levantamento das despesas",
      blocks: [
        {
          t: "note",
          text: "Objetivo: identificar o custo de vida e compreender para onde o dinheiro está indo.",
        },
        { t: "refs", ids: ["q14", "q15", "q16", "q19"], title: "O que a cliente já respondeu no formulário" },
        {
          t: "table",
          id: "e3_fixas",
          title: "Despesas fixas",
          origin: true,
          fixed: ["Moradia", "Água", "Energia", "Internet e telefone", "Educação", "Saúde", "Transporte", "Outras"],
          columns: [
            { key: "despesa", label: "Despesa" },
            { key: "valor", label: "Valor mensal", input: "money" },
            { key: "venc", label: "Vencimento" },
          ],
        },
        {
          t: "table",
          id: "e3_variaveis",
          title: "Despesas variáveis",
          origin: true,
          fixed: ["Alimentação", "Lazer", "Compras pessoais", "Cuidados pessoais", "Aplicativos e entregas", "Outras"],
          columns: [
            { key: "categoria", label: "Categoria" },
            { key: "valor", label: "Média mensal estimada", input: "money" },
            { key: "obs", label: "Observações" },
          ],
        },
        {
          t: "list",
          title: "Perguntas orientadoras",
          items: [
            "Quais despesas mudam bastante de um mês para outro?",
            "Existem gastos que a cliente não costuma perceber?",
            "Há despesas compartilhadas?",
            "Existem despesas anuais ou sazonais?",
            "Quais despesas poderiam ser revistas?",
          ],
        },
        { t: "field", id: "e3_total", label: "Total estimado de despesas", input: "money", origin: true },
        { t: "text", id: "e3_atencao", label: "Despesas que merecem atenção" },
      ],
    },
    {
      id: "e4",
      title: "Etapa 4 — Cartões e parcelamentos",
      blocks: [
        {
          t: "note",
          text: "Objetivo: compreender o comprometimento da renda atual e futura.",
        },
        { t: "refs", ids: ["q17", "q18"], title: "O que a cliente já respondeu no formulário" },
        {
          t: "table",
          id: "e4_cartoes",
          title: "Para cada cartão",
          layout: "vertical",
          origin: true,
          columns: [
            { key: "inst", label: "Instituição" },
            { key: "limite", label: "Limite", input: "money" },
            { key: "fatura", label: "Fatura atual", input: "money" },
            { key: "venc", label: "Vencimento" },
            { key: "fech", label: "Fechamento" },
            { key: "parc", label: "Compras parceladas futuras" },
            { key: "comprometido", label: "Valor já comprometido nos próximos meses", input: "money" },
          ],
        },
        {
          t: "list",
          title: "Perguntas",
          items: [
            "A cliente costuma pagar a fatura integralmente?",
            "Existe saldo rotativo?",
            "Existem parcelamentos que comprometem os próximos meses?",
            "O cartão é utilizado para despesas essenciais por falta de dinheiro?",
            "Há compras parceladas em cartões de outras pessoas?",
          ],
        },
        { t: "text", id: "e4_obs", label: "Observações e pontos de atenção" },
      ],
    },
    {
      id: "e5",
      title: "Etapa 5 — Levantamento das dívidas",
      blocks: [
        {
          t: "note",
          text: "Objetivo: conhecer as dívidas existentes e identificar aquelas que precisam de atenção prioritária.",
        },
        { t: "refs", ids: ["q20", "q21", "q22", "q23", "q24"], title: "O que a cliente já respondeu no formulário" },
        {
          t: "table",
          id: "e5_dividas",
          origin: true,
          minRows: 1,
          columns: [
            { key: "credor", label: "Credor" },
            { key: "tipo", label: "Tipo de dívida" },
            { key: "saldo", label: "Saldo devedor", input: "money" },
            { key: "parcela", label: "Parcela", input: "money" },
            { key: "atrasada", label: "Atrasada?", input: "select", options: ["Sim", "Não"] },
          ],
        },
        {
          t: "list",
          title: "Para cada dívida, levantar quando possível",
          items: [
            "Quantidade de parcelas restantes.",
            "Taxa de juros.",
            "Tempo de atraso.",
            "Valor atualizado para quitação.",
            "Existência de proposta de negociação.",
            "Consequências do atraso.",
            "Documentos disponíveis.",
          ],
        },
        { t: "text", id: "e5_levantamento", label: "Detalhes levantados por dívida" },
        {
          t: "list",
          title: "Perguntas",
          ordered: true,
          items: [
            "Qual dívida mais preocupa você?",
            "Já tentou negociar alguma delas?",
            "Está pagando alguma dívida com outra dívida?",
            "Existem dívidas que não foram mencionadas no formulário?",
            "Há alguma cobrança ou situação urgente?",
          ],
        },
        { t: "text", id: "e5_prioridade", label: "Dívidas que exigem prioridade" },
        { t: "text", id: "e5_pendente", label: "Informações ainda pendentes de confirmação" },
      ],
    },
    {
      id: "e6",
      title: "Etapa 6 — Reserva e objetivos",
      blocks: [
        {
          t: "note",
          text: "Objetivo: identificar recursos disponíveis e metas financeiras.",
        },
        { t: "refs", ids: ["q25", "q26", "q27", "q28"], title: "O que a cliente já respondeu no formulário" },
        {
          t: "list",
          items: [
            "Possui dinheiro guardado?",
            "Qual o valor disponível?",
            "Existe algum objetivo de curto prazo?",
            "Existem despesas importantes previstas?",
            "Qual objetivo gostaria de priorizar nos próximos 30 dias?",
          ],
        },
        { t: "text", id: "e6_valor", label: "Dinheiro guardado e valor disponível", origin: true },
        { t: "text", id: "e6_objetivos", label: "Objetivos identificados" },
        { t: "text", id: "e6_obs", label: "Observações" },
      ],
    },
    {
      id: "e7",
      title: "Etapa 7 — Organização financeira e comportamento",
      blocks: [
        {
          t: "note",
          text: "Objetivo: compreender os hábitos que influenciam a situação financeira.",
        },
        { t: "refs", ids: ["q29", "q30", "q31"], title: "O que a cliente já respondeu no formulário" },
        {
          t: "list",
          title: "Investigar",
          items: [
            "Como a cliente costuma controlar seus gastos?",
            "Utiliza planilhas, aplicativos ou anotações?",
            "Costuma consultar o saldo antes de comprar?",
            "Faz planejamento antes de assumir compromissos?",
            "Tem dificuldade para controlar compras por impulso?",
            "Costuma esquecer vencimentos?",
            "Consegue separar dinheiro para objetivos?",
          ],
        },
        { t: "text", id: "e7_positivos", label: "Hábitos positivos identificados" },
        { t: "text", id: "e7_trabalhar", label: "Comportamentos que precisam ser trabalhados" },
        { t: "text", id: "e7_dificuldades", label: "Dificuldades de organização" },
      ],
    },
    {
      id: "e8",
      title: "Etapa 8 — Apresentação do ROSAN LIFE",
      blocks: [
        {
          t: "note",
          text: "Objetivo: apresentar a ferramenta que será utilizada durante a consultoria.",
        },
        {
          t: "check",
          id: "e8_check",
          title: "Durante a reunião",
          items: [
            "Explicar a finalidade do ROSAN LIFE.",
            "Apresentar o painel principal.",
            "Mostrar como registrar receitas.",
            "Mostrar como registrar despesas.",
            "Explicar categorias e organização das movimentações.",
            "Mostrar como consultar o resultado financeiro.",
            "Explicar como acompanhar contas a pagar e compromissos, conforme as funcionalidades disponíveis.",
          ],
        },
        {
          t: "note",
          text: "Orientação para a cliente: a partir desta reunião, a cliente começará a registrar suas novas movimentações no ROSAN LIFE. Não é necessário lançar todo o histórico financeiro antigo manualmente.",
        },
        { t: "text", id: "e8_duvidas", label: "Dúvidas apresentadas pela cliente" },
        { t: "text", id: "e8_orientacoes", label: "Orientações adicionais" },
      ],
    },
    {
      id: "e9",
      title: "Etapa 9 — Encerramento e pendências",
      blocks: [
        {
          t: "note",
          text: "Objetivo: definir o que será feito pela cliente e pela gestora após a reunião.",
        },
        { t: "table", id: "e9_cliente", title: "Pendências da cliente", columns: pendencias, minRows: 3 },
        { t: "table", id: "e9_gestora", title: "Pendências da gestora", columns: pendencias, minRows: 3 },
      ],
    },
    {
      id: "final",
      title: "Registro final da reunião",
      blocks: [
        { t: "text", id: "f_info", label: "Principais informações levantadas" },
        { t: "text", id: "f_analise", label: "Situações que precisam de análise" },
        { t: "text", id: "f_docs", label: "Documentos pendentes" },
        { t: "text", id: "f_prioridades", label: "Prioridades para a próxima etapa" },
        { t: "field", id: "f_segunda", label: "Data prevista da segunda reunião", input: "date" },
        { t: "field", id: "f_resp", label: "Responsável pelo atendimento" },
      ],
    },
  ],
};
