import type { DocTemplate, TableColumn } from "../pf-docs";

const valor = (label = "Valor"): TableColumn => ({ key: "valor", label, input: "money" });
const pct: TableColumn = { key: "pct", label: "% da renda" };

/** Planejamento Financeiro Pessoal — documento entregue à cliente na 2ª reunião. Modelo da Rosan Finanças. */
export const PLANEJAMENTO: DocTemplate = {
  kind: "PLANEJAMENTO",
  title: "Planejamento Financeiro Pessoal",
  subtitle: "Rosan Finanças · Elaborado a partir do Diagnóstico Financeiro",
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
        { t: "field", id: "data", label: "Data de elaboração", input: "date" },
        { t: "field", id: "periodo", label: "Período de planejamento (mês/ano a mês/ano)" },
        { t: "field", id: "responsavel", label: "Responsável" },
      ],
    },
    {
      id: "s1",
      title: "1. Apresentação do planejamento",
      blocks: [
        {
          t: "note",
          text: "Este planejamento foi elaborado a partir das informações levantadas no Diagnóstico Financeiro, considerando a realidade atual da cliente, renda, despesas, compromissos financeiros e objetivos pessoais. O objetivo é estabelecer uma organização financeira possível de executar, com mais clareza sobre o uso do dinheiro, cumprimento dos compromissos e avanço em direção aos objetivos.",
        },
        { t: "text", id: "s1_direcionamento", label: "Principal direcionamento do planejamento (a prioridade financeira da cliente)", rows: 3 },
      ],
    },
    {
      id: "s2",
      title: "2. Resumo da situação financeira",
      blocks: [
        {
          t: "table",
          id: "s2_resumo",
          origin: true,
          fixed: ["Renda mensal total", "Despesas essenciais", "Despesas não essenciais", "Parcelamentos e dívidas", "Total de despesas mensais", "Saldo mensal atual", "Valor destinado aos objetivos"],
          columns: [{ key: "indicador", label: "Indicador" }, valor()],
        },
        { t: "text", id: "s2_analise", label: "Análise da situação atual (pontos de atenção e oportunidades de melhoria)", rows: 5 },
      ],
    },
    {
      id: "s3",
      title: "3. Distribuição da renda",
      blocks: [
        { t: "note", text: "Define como a renda mensal será distribuída, considerando as necessidades, responsabilidades e prioridades da cliente." },
        {
          t: "table",
          id: "s3_distribuicao",
          fixed: ["Moradia", "Alimentação", "Transporte", "Saúde", "Educação", "Contas e serviços", "Lazer e estilo de vida", "Dívidas e parcelamentos", "Reserva financeira", "Metas pessoais", "Outras despesas", "TOTAL"],
          columns: [{ key: "destinacao", label: "Destinação" }, valor("Valor planejado"), pct],
        },
        { t: "text", id: "s3_orientacao", label: "Orientação personalizada", rows: 4 },
      ],
    },
    {
      id: "s4",
      title: "4. Orçamento mensal personalizado",
      blocks: [
        { t: "note", text: "O orçamento estabelece o limite de gastos para cada categoria, ajudando a evitar excessos e manter o equilíbrio financeiro." },
        {
          t: "table",
          id: "s4_orcamento",
          fixed: ["Moradia", "Alimentação", "Transporte", "Saúde", "Educação", "Lazer", "Compras pessoais", "Assinaturas e serviços", "Outros", "TOTAL"],
          columns: [
            { key: "categoria", label: "Categoria" },
            { key: "limite", label: "Limite mensal", input: "money" },
            { key: "atual", label: "Gasto atual", input: "money" },
            { key: "dif", label: "Diferença", input: "money" },
          ],
        },
        {
          t: "list",
          title: "Regras do orçamento",
          items: [
            "Respeitar os limites estabelecidos para cada categoria.",
            "Acompanhar os gastos durante o mês.",
            "Evitar utilizar o limite de uma categoria sem avaliar o impacto nas demais.",
            "Revisar o orçamento quando houver mudanças relevantes na renda ou nas despesas.",
          ],
        },
        { t: "text", id: "s4_atencao", label: "Categorias que precisam de maior atenção", rows: 3 },
      ],
    },
    {
      id: "s5",
      title: "5. Organização das despesas",
      blocks: [
        { t: "note", text: "Ajustes recomendados para adequar as despesas à realidade financeira da cliente." },
        {
          t: "table",
          id: "s5_ajustes",
          minRows: 3,
          columns: [
            { key: "despesa", label: "Despesa ou categoria" },
            { key: "situacao", label: "Situação atual" },
            { key: "ajuste", label: "Ajuste recomendado" },
            { key: "economia", label: "Economia estimada", input: "money" },
          ],
        },
        { t: "text", id: "s5_orientacoes", label: "Principais orientações (mudanças prioritárias e como colocá-las em prática)", rows: 4 },
      ],
    },
    {
      id: "s6",
      title: "6. Planejamento financeiro anual",
      blocks: [
        { t: "note", text: "Projeção dos próximos 12 meses, considerando renda, despesas previstas, compromissos, sazonalidades e objetivos." },
        {
          t: "table",
          id: "s6_anual",
          fixed: ["Mês 1", "Mês 2", "Mês 3", "Mês 4", "Mês 5", "Mês 6", "Mês 7", "Mês 8", "Mês 9", "Mês 10", "Mês 11", "Mês 12"],
          columns: [
            { key: "mes", label: "Mês" },
            { key: "renda", label: "Renda prevista", input: "money" },
            { key: "despesas", label: "Despesas previstas", input: "money" },
            { key: "metas", label: "Metas e reservas", input: "money" },
            { key: "saldo", label: "Saldo projetado", input: "money" },
          ],
        },
        {
          t: "table",
          id: "s6_extra",
          title: "Despesas extraordinárias previstas",
          minRows: 1,
          columns: [
            { key: "despesa", label: "Despesa" },
            { key: "mes", label: "Mês previsto" },
            valor("Valor estimado"),
          ],
        },
        { t: "text", id: "s6_orientacao", label: "Orientação para o período", rows: 4 },
      ],
    },
    {
      id: "s7",
      title: "7. Previsão do saldo financeiro",
      blocks: [
        {
          t: "table",
          id: "s7_saldo",
          fixed: ["Saldo inicial", "Entradas previstas", "Despesas previstas", "Pagamentos de dívidas", "Valores destinados às metas", "Saldo final projetado"],
          columns: [{ key: "descricao", label: "Descrição" }, valor()],
        },
        { t: "text", id: "s7_analise", label: "Análise da projeção (sobra, meses de atenção, ajustes necessários)", rows: 4 },
      ],
    },
    {
      id: "s8",
      title: "8. Reserva financeira",
      blocks: [
        { t: "field", id: "s8_objetivo", label: "Objetivo (ex.: construir uma reserva de emergência)" },
        {
          t: "table",
          id: "s8_reserva",
          fixed: ["Custo mensal essencial", "Reserva desejada", "Valor já acumulado", "Valor que falta acumular", "Aporte mensal planejado", "Previsão para atingir a meta"],
          columns: [{ key: "indicador", label: "Indicador" }, { key: "valor", label: "Valor (ou data na última linha)" }],
        },
        { t: "text", id: "s8_estrategia", label: "Estratégia recomendada", rows: 4 },
      ],
    },
    {
      id: "s9",
      title: "9. Objetivos financeiros",
      blocks: [
        { t: "note", text: "Os objetivos são organizados por prioridade, prazo e capacidade de execução." },
        {
          t: "table",
          id: "s9_objetivos",
          minRows: 3,
          columns: [
            { key: "objetivo", label: "Objetivo" },
            { key: "prioridade", label: "Prioridade", input: "select", options: ["Alta", "Média", "Baixa"] },
            { key: "necessario", label: "Valor necessário", input: "money" },
            { key: "prazo", label: "Prazo", input: "date" },
            { key: "mensal", label: "Valor mensal", input: "money" },
          ],
        },
        { t: "text", id: "s9_direcionamento", label: "Direcionamento (quais objetivos priorizar e por quê)", rows: 4 },
      ],
    },
    {
      id: "s10",
      title: "10. Recomendações personalizadas",
      blocks: [
        { t: "note", text: "Principais recomendações para melhorar a organização financeira, a partir da análise realizada." },
        {
          t: "table",
          id: "s10_recomendacoes",
          minRows: 5,
          columns: [{ key: "recomendacao", label: "Recomendação (a primeira é a prioritária)" }],
        },
      ],
    },
    {
      id: "s11",
      title: "11. Conclusão do planejamento",
      blocks: [
        {
          t: "note",
          text: "O planejamento financeiro não deve ser visto como uma limitação, mas como uma ferramenta para utilizar o dinheiro com mais consciência e direcionamento.",
        },
        { t: "text", id: "s11_compromisso", label: "Seu principal compromisso financeiro neste momento", rows: 3 },
        { t: "text", id: "s11_resultado", label: "Resultado esperado", rows: 3 },
      ],
    },
  ],
};
