/** Formulário de Início da Consultoria Financeira PF. As respostas são declaradas pela cliente. */
export type IntakeType = "text" | "long" | "date" | "tel" | "single" | "multi";
export type IntakeQuestion = {
  id: string; // q1..q35
  n: number;
  label: string;
  type: IntakeType;
  options?: string[];
  hint?: string;
  required?: boolean;
};
export type IntakeSection = {
  key: string;
  title: string;
  questions: IntakeQuestion[];
};

const q = (
  n: number,
  label: string,
  type: IntakeType,
  extra: Partial<IntakeQuestion> = {},
): IntakeQuestion => ({ id: `q${n}`, n, label, type, ...extra });

export const INTAKE_TITLE = "Vamos começar a organizar sua vida financeira?";
export const INTAKE_INTRO = [
  "Seja bem-vinda à Consultoria Financeira Pessoal da Rosan Finanças!",
  "Este formulário é o primeiro passo da nossa jornada. Queremos conhecer um pouco da sua realidade, entender suas principais dificuldades e identificar o que você deseja transformar na sua vida financeira.",
  "Não existem respostas certas ou erradas. Responda com sinceridade e, caso não saiba algum valor exato, pode informar uma estimativa.",
];
export const INTAKE_FINAL = [
  "Obrigada por compartilhar essas informações!",
  "Na nossa primeira reunião, vamos conversar sobre suas respostas, aprofundar os pontos importantes e começar a construir um caminho mais organizado e consciente para sua vida financeira.",
  "Rosan Finanças — Organização financeira para uma vida com mais clareza e tranquilidade.",
];

export const INTAKE_SECTIONS: IntakeSection[] = [
  {
    key: "sobre",
    title: "Sobre você",
    questions: [
      q(1, "Nome completo", "text", { required: true }),
      q(2, "Como prefere ser chamada?", "text"),
      q(3, "Data de nascimento", "date"),
      q(4, "Telefone/WhatsApp", "tel"),
      q(5, "Profissão ou ocupação atual", "text"),
      q(6, "Você trabalha como:", "single", {
        options: [
          "CLT",
          "Autônoma",
          "Empresária ou empreendedora",
          "Servidora pública",
          "Aposentada ou pensionista",
          "Outra situação",
        ],
      }),
      q(7, "Você mora:", "single", {
        options: [
          "Sozinha",
          "Com companheiro(a)",
          "Com familiares",
          "Com filhos",
          "Outra situação",
        ],
      }),
      q(
        8,
        "Existem pessoas que dependem financeiramente de você? Se sim, quantas?",
        "text",
      ),
    ],
  },
  {
    key: "renda",
    title: "Sua renda",
    questions: [
      q(9, "Atualmente, qual é sua principal fonte de renda?", "long"),
      q(10, "Sua renda mensal costuma ser:", "single", {
        options: ["Fixa", "Variável", "Uma combinação de renda fixa e variável"],
      }),
      q(11, "Aproximadamente, quanto você recebe por mês?", "text", {
        hint: "Pode ser uma estimativa.",
      }),
      q(
        12,
        "Você possui outras fontes de renda? Quais e quanto representam aproximadamente?",
        "long",
      ),
      q(
        13,
        "Sua renda costuma ser suficiente para pagar suas despesas mensais?",
        "long",
      ),
    ],
  },
  {
    key: "despesas",
    title: "Suas despesas",
    questions: [
      q(14, "Você sabe aproximadamente quanto gasta por mês?", "single", {
        options: [
          "Sim, tenho controle",
          "Tenho uma noção, mas não acompanho tudo",
          "Não sei quanto gasto",
        ],
      }),
      q(15, "Quais são hoje suas principais despesas?", "long"),
      q(
        16,
        "Você divide despesas da casa com alguém? Como funciona essa divisão?",
        "long",
      ),
      q(17, "Você costuma fazer compras parceladas?", "single", {
        options: ["Frequentemente", "Às vezes", "Raramente", "Nunca"],
      }),
      q(18, "Você utiliza cartão de crédito?", "single", {
        options: ["Sim, um cartão", "Sim, mais de um cartão", "Não utilizo"],
      }),
      q(
        19,
        "Você sente que perde o controle dos gastos em alguma situação específica? Se sim, conte um pouco.",
        "long",
      ),
    ],
  },
  {
    key: "dividas",
    title: "Dívidas e compromissos",
    questions: [
      q(20, "Atualmente, você possui dívidas ou parcelas em aberto?", "single", {
        options: [
          "Sim, estou com pagamentos em dia",
          "Sim, tenho pagamentos atrasados",
          "Tenho empréstimos ou financiamentos",
          "Não possuo dívidas",
        ],
      }),
      q(21, "Se possui dívidas, quais são os principais tipos?", "multi", {
        options: [
          "Cartão de crédito",
          "Empréstimo pessoal",
          "Financiamento",
          "Cheque especial",
          "Contas atrasadas",
          "Compras parceladas",
          "Outras",
        ],
      }),
      q(22, "Aproximadamente, quanto você acredita dever atualmente?", "text", {
        hint: "Pode ser uma estimativa.",
      }),
      q(
        23,
        "As dívidas estão comprometendo sua capacidade de pagar as despesas do mês?",
        "long",
      ),
      q(
        24,
        "Existe alguma dívida ou cobrança que esteja causando preocupação urgente?",
        "long",
      ),
    ],
  },
  {
    key: "reserva",
    title: "Reserva e objetivos",
    questions: [
      q(25, "Você possui algum dinheiro guardado?", "single", {
        options: [
          "Sim, tenho uma reserva",
          "Tenho algum valor guardado, mas não considero uma reserva",
          "Não tenho dinheiro guardado",
        ],
      }),
      q(26, "Você possui algum objetivo financeiro atualmente? Qual?", "long"),
      q(27, "O que gostaria de conquistar ou mudar nos próximos meses?", "long"),
      q(
        28,
        "Existe algum gasto importante previsto para os próximos meses?",
        "long",
      ),
    ],
  },
  {
    key: "relacao",
    title: "Sua relação com o dinheiro",
    questions: [
      q(29, "Qual é sua maior dificuldade quando o assunto é dinheiro?", "long"),
      q(
        30,
        "O que você acredita que mais atrapalha sua organização financeira hoje?",
        "long",
      ),
      q(
        31,
        "Você já tentou organizar sua vida financeira anteriormente? Como foi?",
        "long",
      ),
      q(
        32,
        "Como você se sente quando pensa na sua situação financeira atualmente?",
        "long",
      ),
    ],
  },
  {
    key: "expectativas",
    title: "Expectativas com a consultoria",
    questions: [
      q(
        33,
        "O que fez você procurar a Rosan Finanças neste momento?",
        "long",
      ),
      q(
        34,
        "Qual seria a principal transformação que gostaria de alcançar ao final dos nossos 30 dias?",
        "long",
      ),
      q(
        35,
        "Existe alguma informação importante sobre sua vida financeira que ainda não perguntamos e que você gostaria de compartilhar?",
        "long",
      ),
    ],
  },
];

export const INTAKE_QUESTIONS = INTAKE_SECTIONS.flatMap((s) => s.questions);
export const INTAKE_QUESTION_BY_ID = new Map(
  INTAKE_QUESTIONS.map((x) => [x.id, x]),
);

export const INTAKE_STATUSES = [
  "NAO_GERADO",
  "LINK_GERADO",
  "ENVIADO",
  "EM_PREENCHIMENTO",
  "RESPONDIDO",
] as const;
export type IntakeStatus = (typeof INTAKE_STATUSES)[number];
export const INTAKE_STATUS_LABEL: Record<IntakeStatus, string> = {
  NAO_GERADO: "Não gerado",
  LINK_GERADO: "Link gerado",
  ENVIADO: "Enviado",
  EM_PREENCHIMENTO: "Em preenchimento",
  RESPONDIDO: "Respondido",
};

export type IntakeAnswers = Record<string, string | string[]>;

const MAX_LONG = 4000;
const MAX_TEXT = 300;

/** Limpa e valida as respostas recebidas; ignora perguntas desconhecidas. Devolve só o que for válido. */
export function sanitizeAnswers(raw: unknown): IntakeAnswers {
  const out: IntakeAnswers = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const def = INTAKE_QUESTION_BY_ID.get(id);
    if (!def) continue;
    if (def.type === "multi") {
      const arr = Array.isArray(v) ? v : [];
      const ok = arr.filter(
        (x): x is string => typeof x === "string" && !!def.options?.includes(x),
      );
      if (ok.length) out[id] = [...new Set(ok)];
    } else if (def.type === "single") {
      if (typeof v === "string" && def.options?.includes(v)) out[id] = v;
    } else if (def.type === "date") {
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) out[id] = v;
    } else if (typeof v === "string") {
      const t = v.trim().slice(0, def.type === "long" ? MAX_LONG : MAX_TEXT);
      if (t) out[id] = t;
    }
  }
  return out;
}

export function answeredCount(a: IntakeAnswers): number {
  return INTAKE_QUESTIONS.filter((x) => {
    const v = a[x.id];
    return Array.isArray(v) ? v.length > 0 : !!v;
  }).length;
}

/** Calcula o status a partir dos carimbos de data. */
export function intakeStatus(f: {
  revokedAt?: Date | null;
  completedAt: Date | null;
  lastSavedAt: Date | null;
  sentAt: Date | null;
}): IntakeStatus {
  if (f.completedAt) return "RESPONDIDO";
  if (f.lastSavedAt) return "EM_PREENCHIMENTO";
  if (f.sentAt) return "ENVIADO";
  return "LINK_GERADO";
}
