export type SiteProjectKind = "system" | "project";
export type SiteProjectStage = "no_ar" | "finalizado" | "em_desenvolvimento" | "experimental";

/**
 * Conteúdo semeado da vitrine institucional (MM System Creator): só fatos verificados
 * (currículo, README e site de cada projeto) e só os projetos que o dono autorizou divulgar
 * em 2026-11-05. Clínica One e Super Jarvis ficam de fora. Em 2026-12-01 entrou o Tecnocel, que é a
 * evolução do Reparo360 (um projeto só na vitrine); o jogo (Nebulance) e o sistema de clínica ficam de fora.
 * Sem preço, sem número de usuários,
 * sem depoimento. Módulo puro (sem banco nem dotenv) para o teste importar sem carregar o .env.
 */
export type SeedProject = {
  slug: string;
  kind: SiteProjectKind;
  name: string;
  tagline: string;
  summary: string;
  stage: SiteProjectStage;
  featured: boolean;
  sortOrder: number;
  externalUrl: string | null;
  repoUrl: string | null;
  technologies: string[];
};

export const SITE_PROJECTS_SEED: SeedProject[] = [
  {
    slug: "comandiva",
    kind: "system",
    name: "Comandiva",
    tagline: "Sistema de pedidos e gestão para restaurantes",
    summary:
      "O cliente monta o pedido no cardápio digital, o restaurante aceita no painel e a cozinha segue a fila por ordem de chegada. Reúne gestão de produtos, pedidos, mesas com QR Code, equipe, relatórios e permissões, com cobrança por assinatura.",
    stage: "no_ar",
    featured: true,
    sortOrder: 1,
    // A página de venda (/comercial) foi aposentada em 2026-11-08 e leva a esta mesma página: sem botão "Abrir", para não virar laço.
    externalUrl: null,
    repoUrl: "https://github.com/MayconMeneses/Comandiva",
    technologies: ["React", "TypeScript", "Node.js", "Express", "tRPC", "MySQL", "Drizzle"],
  },
  {
    slug: "agropulso",
    kind: "system",
    name: "AgroPulso",
    tagline: "Caderno de campo digital para produtores rurais",
    summary:
      "Registra propriedades, culturas, safras, atividades de campo, despesas, colheitas e vendas, mostra o resultado de cada safra e gera relatório em PDF e CSV. Funciona sem internet, com os dados no aparelho de quem usa.",
    stage: "finalizado",
    featured: false,
    sortOrder: 2,
    externalUrl: "https://agropulso.mmsystem.tech",
    repoUrl: "https://github.com/MayconMeneses/AgroPulso",
    technologies: ["PWA", "SQLite (WebAssembly)", "IndexedDB"],
  },
  {
    slug: "dashboard-universal",
    kind: "project",
    name: "Dashboard Universal",
    tagline: "Dashboards automáticos a partir dos seus dados",
    summary:
      "Nasceu da rotina de relatórios de endemias. Lê CSV, Excel, Word e PDF com tabelas, JSON, GeoJSON, KML e KMZ, reconhece os tipos de coluna, sinaliza problemas de qualidade e gera dashboards interativos com gráficos explicados, mapa e relatório em PDF. Tem instalador para Windows.",
    stage: "finalizado",
    featured: false,
    sortOrder: 3,
    externalUrl: null,
    repoUrl: "https://github.com/MayconMeneses/Dashboard",
    technologies: ["TypeScript", "React", "Node.js", "Fastify", "SQLite", "Electron", "Chart.js", "Leaflet"],
  },
  {
    slug: "tecnocel",
    kind: "system",
    name: "Tecnocel",
    tagline: "Gestão para lojas de celular e assistências técnicas",
    summary:
      "Evolução do Reparo360. Cuida da assistência técnica de ponta a ponta: ordem de serviço, orçamento, aprovação, entrega, pagamentos, garantia, avisos pelo WhatsApp e relatórios. Cada loja tem os dados isolados das demais.",
    stage: "no_ar",
    featured: false,
    sortOrder: 4,
    // Em uso por um cliente: sem botão "Abrir", para não expor o ambiente da loja.
    externalUrl: null,
    repoUrl: "https://github.com/MayconMeneses/TecnoCel",
    technologies: ["PHP", "Laravel", "Livewire", "PostgreSQL", "Tailwind CSS", "Docker"],
  },
  {
    slug: "solarclub",
    kind: "system",
    name: "SolarClub",
    tagline: "Gestão para empresas de energia solar",
    summary:
      "Acompanha a venda e a instalação de energia solar do primeiro contato ao pós-venda: oportunidades, propostas, projeto, vistoria, instalação e chamados. O cliente final segue tudo por um portal próprio, e cada empresa vê só os próprios dados.",
    // Nome provisório: o nome comercial ainda não foi definido pelo dono.
    stage: "em_desenvolvimento",
    featured: false,
    sortOrder: 5,
    externalUrl: null,
    repoUrl: "https://github.com/MayconMeneses/SolarClub",
    technologies: ["Go", "PostgreSQL", "Vue", "TypeScript", "Tailwind CSS", "PWA"],
  },
  {
    slug: "financeiro",
    kind: "project",
    name: "Financeiro",
    tagline: "Finanças pessoais com o valor livre para gastar",
    summary:
      "Responde a uma pergunta: quanto posso gastar sem comprometer contas, faturas, reservas e objetivos? Reúne receitas, despesas, cartões, orçamento e dinheiro guardado, e mostra como chegou a cada valor. Funciona no computador de quem usa ou em um servidor próprio.",
    stage: "finalizado",
    featured: false,
    sortOrder: 6,
    externalUrl: null,
    repoUrl: "https://github.com/MayconMeneses/Financeiro",
    technologies: ["Python", "Django", "PostgreSQL"],
  },
];
