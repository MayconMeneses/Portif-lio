/**
 * Identificação de quem mantém o site. O dono decidiu NÃO publicar CPF, e-mail nem WhatsApp:
 * só nome e cidade. Quando abrir CNPJ (MEI), preencha `document` e ele aparece no rodapé e nos documentos.
 */
export const COMPANY: { brand: string; name: string; place: string; document: { label: string; value: string } | null } = {
  brand: "MM System Creator",
  name: "Maycon Meneses",
  place: "Croatá, Ceará",
  document: null,
};

/** "pessoa física" enquanto não houver documento de empresa; depois, "CNPJ 00...". Usado na Privacidade e nos Termos. */
export const companyKind = () => (COMPANY.document ? `${COMPANY.document.label} ${COMPANY.document.value}` : "pessoa física");

export const companyFooter = () =>
  [COMPANY.name, COMPANY.document ? `${COMPANY.document.label} ${COMPANY.document.value}` : null, COMPANY.place].filter(Boolean).join(" · ");

/** Redes profissionais que o dono autorizou expor (2026-11-05). Sem e-mail, telefone ou WhatsApp. */
export const SOCIAL_LINKS = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/maycon-meneses" },
  { label: "GitHub", href: "https://github.com/MayconMeneses" },
  { label: "Instagram", href: "https://www.instagram.com/mm_system_creator/" },
] as const;

/**
 * Site de venda (o antigo site comercial do Comandiva, hoje servido pela VPS com a exceção "direto=1").
 * Aberto em nova aba pela página /contratar.
 */
export const SALES_SITE_URL = "https://mmsystem.tech/comercial?direto=1";

/** Site de venda do Tecnocel, servido pela mesma VPS. */
export const TECNOCEL_SALES_SITE_URL = "https://mmsystem.tech/tecnocelComercial";

/** Site de venda por slug de sistema. Hoje o Comandiva e o Tecnocel têm: sistema sem entrada nesta lista mostra só a opção de contato. */
export const SALES_SITE_BY_SYSTEM: Record<string, string> = {
  comandiva: SALES_SITE_URL,
  tecnocel: TECNOCEL_SALES_SITE_URL,
};

/**
 * Serviços confirmados pelo dono (nomes). A frase de cada um descreve o tipo de trabalho em
 * termos gerais; `example` aponta para um projeto real do portfólio que mostra aquele trabalho
 * (slug em site_projects). Nenhum cliente, número ou prazo é afirmado aqui.
 */
export const SERVICE_ITEMS = [
  { name: "Sistemas web sob medida", line: "Aplicações completas, do banco de dados à interface e à cobrança.", example: "comandiva", exampleNote: "Conduzido de ponta a ponta: backend, interface, cobrança e site." },
  { name: "Sistemas de gestão", line: "Cadastros, controle financeiro, equipe e relatórios num só sistema.", example: "agropulso", exampleNote: "Safras, despesas, colheitas, vendas e o resultado de cada safra." },
  { name: "Automação de processos", line: "Tarefas repetitivas, como organizar planilhas e gerar relatórios, feitas pelo sistema.", example: "dashboard-universal", exampleNote: "Importa planilhas e dados de mapa, confere a qualidade e monta o relatório em PDF." },
  { name: "Painéis e relatórios", line: "Gráficos, mapas e indicadores a partir dos seus dados.", example: "dashboard-universal", exampleNote: "12 tipos de gráfico, mapa e relatório em PDF." },
] as const;

export const SERVICES = SERVICE_ITEMS.map(item => item.name);

/** Tecnologias, como estão no currículo do dono. */
export const STACK = [
  { group: "Linguagens", items: ["TypeScript", "JavaScript", "PHP", "Go", "SQL", "Python", "Java", "C", "HTML e CSS"] },
  { group: "Backend e dados", items: ["Node.js", "Laravel", "Livewire", "Django", "Fastify", "Express", "tRPC", "Zod", "Drizzle", "MySQL", "PostgreSQL", "SQLite"] },
  { group: "Interface e desktop", items: ["React", "Vue", "Vite", "Chart.js", "Leaflet", "Electron", "PWA"] },
  { group: "Ferramentas", items: ["Git e GitHub", "Docker", "GitHub Actions", "Testes automatizados", "ESLint"] },
] as const;

/** Quem desenvolve. Formação e cidade autorizadas pelo dono; a Prefeitura aparece só como origem do Dashboard Universal. */
export const ABOUT = {
  role: "Desenvolvedor de software full stack",
  lines: [
    "Estudante de Análise e Desenvolvimento de Sistemas (UniFatecie) e técnico em Informática.",
    "No Comandiva, conduzi tudo: backend, interface, cobrança, site e divulgação nas redes.",
    "O Dashboard Universal nasceu da minha rotina de relatórios de endemias.",
  ],
} as const;
