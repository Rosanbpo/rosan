import type { TaskCategory } from "./enums";

export interface PlanStep {
  phase: string;
  title: string;
  category: TaskCategory;
  offsetDays: number;
  estimatedMinutes: number;
  description?: string;
}

export const RESTRUCTURE_PROJECT_NAME = "Reestruturação da Rosan";

const s = (phase: string, offsetDays: number, title: string, estimatedMinutes: number, description?: string): PlanStep => ({
  phase,
  title,
  category: "ESTRATEGICO",
  offsetDays,
  estimatedMinutes,
  description,
});

const A = "Semanas 1 a 4 · Oferta e venda";
const B = "Semanas 5 a 8 · Entrada e entrega";
const C = "Semanas 9 a 12 · Padrão e medição";

/** Plano de reestruturação da Rosan (6 frentes). `offsetDays` é a posição na linha de 84 dias; ao criar o projeto, as entregas são distribuídas até o prazo final escolhido. */
export const RESTRUCTURE_STEPS: PlanStep[] = [
  // Decisões que destravam o resto
  s(A, 3, "Decidir quantos pacotes de BPO a Rosan vai vender e os nomes", 60, "Ex.: essencial, completo e gestão. Define escopo e volume de lançamentos incluído em cada um."),
  s(A, 5, "Definir faixa de preço de cada pacote e desconto máximo", 90, "Rodar antes a precificação consultiva nos clientes atuais para ver quem está abaixo da margem alvo."),
  s(A, 5, "Decidir se haverá taxa de implantação ou só mensalidade", 30),
  s(A, 7, "Escolher o(a) advogado(a) que vai revisar o contrato", 45),
  // 1. Oferta e precificação
  s(A, 10, "Rodar a precificação consultiva nos clientes atuais", 120, "Marcar clientes abaixo da margem alvo e decidir reajuste ou revisão de escopo."),
  s(A, 14, "Cadastrar tabela de pacotes e faixas na Precificação", 90),
  s(A, 17, "Definir regras de reajuste anual e cobrança de excedente de volume", 60),
  // 2. Proposta
  s(A, 21, "Criar modelo de proposta do pacote 1", 120, "Problema do cliente, escopo, exclusões, prazo de implantação, investimento e próximos passos."),
  s(A, 24, "Criar modelos de proposta dos demais pacotes", 120),
  s(A, 26, "Definir validade da proposta, forma de aceite e checklist de revisão antes do envio", 60),
  // 6. Mensagens (funil)
  s(A, 20, "Revisar as 18 mensagens do funil no tom da marca", 120, "Primeiro contato, pré-reunião, proposta, follow-up, boas-vindas, contrato, acessos, educação e objeções."),
  // 3. Contrato
  s(A, 28, "Enviar o contrato-base para revisão jurídica", 60, "Escopo, SLA, reajuste, multa, confidencialidade e LGPD."),
  s(B, 42, "Incorporar os ajustes do advogado ao contrato-base", 90),
  s(B, 45, "Criar anexo de escopo por pacote", 90),
  // 4. Jornada
  s(B, 31, "Desenhar a jornada oficial do cliente com marcos", 120, "Diagnóstico, mapeamento, proposta, contrato, implantação, rotina mensal, fechamento, renovação ou saída."),
  s(B, 35, "Definir prazo máximo e responsável de cada etapa da jornada", 60),
  s(B, 38, "Definir prazo-alvo de implantação de cliente novo", 30),
  s(B, 42, "Ajustar as esteiras do sistema à jornada oficial", 120),
  // 5. Processos
  s(B, 33, "Ler os 16 POPs e marcar: manter, reescrever ou descartar", 180),
  s(B, 38, "Reescrever POP de conciliação bancária", 120),
  s(B, 42, "Reescrever POP de contas a pagar", 120),
  s(B, 46, "Reescrever POP de fechamento mensal", 120),
  s(B, 50, "Reescrever POP de relatório gerencial", 120),
  s(B, 54, "Reescrever POP da régua de cobrança", 120),
  // 6. Mensagens e e-mails da operação
  s(B, 48, "Criar mensagens da operação", 150, "Pedido de documentos, lembrete antes do fechamento, entrega do relatório, aviso de atraso, pesquisa de satisfação, reajuste, renovação e despedida."),
  s(B, 55, "Criar 3 e-mails padrão: boas-vindas, entrega mensal e cobrança gentil", 120),
  // Fechamento
  s(C, 63, "Atribuir dono e data de revisão a cada POP restante", 60),
  s(C, 70, "Revisar os demais POPs", 240),
  s(C, 75, "Definir indicadores: taxa de fechamento, prazo de implantação, margem por cliente e NPS", 90),
  s(C, 80, "Revisão geral do que foi padronizado e ajustes", 120),
  s(C, 84, "Reunião de encerramento: o que funcionou e o que entra no próximo ciclo", 60),
];

export const RESTRUCTURE_DAYS = Math.max(...RESTRUCTURE_STEPS.map((x) => x.offsetDays));
