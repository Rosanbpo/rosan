/** Manual oficial de identidade, marketing e comunicação da Rosan Finanças (definido pela Roberta). */
export const BRAND_COLORS = [
  { name: "Azul-marinho", hex: "#0B1632", use: "Cor principal. Confiança, estabilidade e autoridade. É o azul do quadrado da logo." },
  { name: "Dourado", hex: "#D2B37D", use: "Destaque: detalhes, linhas e palavras de atenção. Uso equilibrado." },
  { name: "Branco", hex: "#FFFFFF", use: "Fundos, textos e composições leves." },
  { name: "Marrom", hex: "#6E4E40", use: "Complementar, de forma pontual." },
  { name: "Off-white", hex: "#F6F4EF", use: "Fundos claros, carrosséis educativos e posts institucionais." },
] as const;

export type ManualSection = { title: string; intro?: string; items: string[] };

export const MANUAL_SECTIONS: ManualSection[] = [
  {
    title: "Essência",
    items: [
      "Gestão financeira profissional, comunicação simples e próxima, tecnologia a favor da organização e clareza para o empresário tomar decisões melhores.",
      "Sofisticada na apresentação, simples na comunicação e estratégica na entrega.",
      "Personalidade: profissional, moderna, organizada, inovadora, eficiente, estratégica, próxima, acolhedora e confiável.",
      "Autoridade sem arrogância e proximidade sem perder o profissionalismo.",
    ],
  },
  {
    title: "Posicionamento",
    items: [
      "O financeiro é parte estratégica do negócio, não só uma obrigação administrativa.",
      "Público: pequenos e médios empresários (clínicas, advocacia, imobiliárias, agências, infoprodutores, prestadores de serviços, comércio).",
      "Dores: misturam contas, não sabem quanto lucram, decidem sem informação, não têm rotina financeira, perdem tempo com o financeiro.",
      "O BPO Financeiro nunca é reduzido a uma lista de tarefas: destaque organização, clareza, acompanhamento, informação para decidir, mais tempo e segurança no planejamento.",
      "Sem promessa de lucro ou crescimento garantido. Sem preços ou condições que não foram informados.",
    ],
  },
  {
    title: "Fontes e estética",
    items: [
      "Juana: títulos, chamadas, frases de impacto e palavras de destaque.",
      "Montserrat: subtítulos, textos, legendas, institucional e comercial.",
      "Nenhuma outra fonte e nenhuma cor nova sem autorização.",
      "Estética elegante, moderna, minimalista, leve e organizada. Todo elemento precisa ter uma função.",
      "Pode usar: caixas com transparência, formas discretas, linhas finas, detalhes dourados, fotos profissionais, fundos lisos.",
      "Evitar: excesso de informação, muitas cores, ícones desnecessários, textos pequenos, sombras exageradas, efeitos chamativos, aparência infantil e templates genéricos.",
      "Formatos: feed e carrossel 1080 x 1350; stories 1080 x 1920. Margens de segurança e boa leitura no celular.",
    ],
  },
  {
    title: "Como escrever",
    items: [
      "Simples, direta, natural, acolhedora, próxima, profissional e clara. Frases curtas, uma ideia por vez.",
      "Fale de situações que o empresário reconhece na rotina: mostre o problema, as consequências e uma possibilidade de solução.",
      "Primeiro gere identificação e confiança; não venda o tempo todo.",
      "Evite jargão, textos formais, linguagem robótica, promessas exageradas, excesso de emojis e frases motivacionais vazias.",
      "Não use: \"Imagine transformar sua empresa...\", \"Gratidão pela confiança...\", \"É com imensa satisfação...\", \"Venha revolucionar suas finanças...\", \"Sua empresa merece o extraordinário...\".",
    ],
  },
  {
    title: "Instagram",
    intro: "Objetivos: autoridade, atrair empresários, identificação, educar, apresentar os serviços, gerar conversas e confiança na marca e na fundadora.",
    items: [
      "Pilar 1 · Educação financeira empresarial.",
      "Pilar 2 · Dores e identificação.",
      "Pilar 3 · Autoridade e posicionamento.",
      "Pilar 4 · Apresentação dos serviços.",
      "Pilar 5 · Relacionamento e bastidores.",
      "Carrossel: capa que desperta curiosidade, problema, desenvolvimento com exemplos, consequências, solução e chamada para ação. Uma ideia por página.",
      "Legenda: comece com identificação, explique de forma simples, traga uma reflexão e termine com uma chamada coerente. Curta e sem repetir o carrossel.",
      "Varie as chamadas para ação (ex.: \"Quer organizar o financeiro da sua empresa? Vamos conversar.\").",
      "Datas: aproveite dezembro e início de ano (preparar 2027, revisar o ano) sem pressão. Verifique datas e tendências antes de usar.",
    ],
  },
  {
    title: "Comercial, WhatsApp e e-mail",
    items: [
      "Abordagem consultiva: aproximação, entender a necessidade, identificar problemas, apresentar a solução, mostrar valor e convidar a avançar.",
      "Primeira mensagem breve e natural, sem apresentação enorme e sem presumir que o lead conhece a Rosan.",
      "WhatsApp: curto, natural, educado e objetivo. Emoji só quando fizer sentido (coração azul em relacionamento e institucional). Deixe claro o que se comunica e a ação esperada.",
      "E-mail: assunto objetivo, saudação, contexto breve, informações organizadas, próximo passo e encerramento cordial. Sem linguagem jurídica ou corporativa desnecessária.",
      "Modelos reutilizáveis com campos: [Nome do cliente], [Nome da empresa], [Data], [Valor], [Descrição], [Prazo], [Link].",
      "Materiais institucionais (propostas, apresentações, onboarding, comunicados, resultados): mesma identidade e linguagem, pouco texto, informações importantes em destaque.",
    ],
  },
  {
    title: "Regras inegociáveis",
    items: [
      "Respeitar a identidade oficial, com Juana e Montserrat e só a paleta oficial.",
      "Linguagem simples, acolhedora, próxima e profissional, com textos curtos.",
      "Sem frases genéricas, promessas exageradas ou informações comerciais inventadas.",
      "Priorizar a clareza e a experiência de quem recebe.",
      "Manter consistência entre Instagram, WhatsApp, e-mails e materiais institucionais.",
      "Entregar materiais revisados e prontos para uso.",
    ],
  },
];
