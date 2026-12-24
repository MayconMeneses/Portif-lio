// RASCUNHO - revisar. Texto escrito só com fatos conferidos nos documentos e no código do repositório do Comandiva.
// O dono revisa cada frase antes de publicar. As referências (arquivo:linha) de cada trecho estão no relatório da entrega.
// Nada aqui afirma uso real, clientes, faturamento ou métricas: o que existe é o que o código e os documentos mostram.

export type CaseItem = { head?: string; text: string };
export type CaseSection = { id: string; title: string; items: CaseItem[] };
export type CaseStudy = { sections: CaseSection[]; facts: { label: string; value: string }[] };

export const CASE_STUDIES: Record<string, CaseStudy> = {
  comandiva: {
    facts: [
      { label: "Tipo", value: "Sistema de pedidos para restaurantes" },
      { label: "Stack", value: "React, Express, tRPC, Drizzle, MySQL" },
      { label: "Modelo", value: "Um ambiente isolado por restaurante" },
      { label: "Pagamento", value: "Pix e cartão, com Mercado Pago" },
    ],
    sections: [
      {
        id: "problema",
        title: "Problema",
        items: [
          { text: "O Comandiva nasceu como o sistema de pedidos online de um restaurante de Croatá, no Ceará. O cliente monta o pedido pelo cardápio público, para entrega, retirada ou mesa, e a equipe cuida de tudo por um painel. Roda de forma independente, sem depender de plataforma pronta." },
          { text: "A mesma base foi organizada para atender vários restaurantes por assinatura, o que levou à pergunta de como separar os dados de cada um." },
        ],
      },
      {
        id: "restricoes",
        title: "Restrições",
        items: [
          { text: "Pedidos, cardápio e clientes de um restaurante não podem ficar no sistema de cobrança nem se misturar com os de outro." },
          { text: "O número do cartão nunca passa pelo sistema: o pagamento com cartão acontece numa página hospedada pelo Mercado Pago." },
          { text: "O preço anunciado é o preço cobrado, inclusive quando só um produto está em promoção." },
          { text: "O banco só evolui com migrations aditivas, nunca destrutivas." },
        ],
      },
      {
        id: "decisoes",
        title: "Decisões e alternativas rejeitadas",
        items: [
          { head: "Um ambiente por restaurante.", text: "Cada restaurante roda em um deployment próprio, com banco e armazenamento de imagens próprios. A alternativa, um banco compartilhado entre todos, foi descartada de forma explícita. O custo aparece no cadastro de novos clientes, que hoje é manual, em cinco passos." },
          { head: "Painel Master só com cobrança e licença.", text: "Planos, assinaturas e o cadastro dos restaurantes ficam num serviço central que nunca guarda dado operacional. O app consulta esse serviço em intervalos e guarda o último estado conhecido: se a consulta falhar, o restaurante continua funcionando com a licença anterior. Recursos de planos pagos são bloqueados no servidor, não só escondidos na tela." },
          { head: "Um Painel Master para mais de um sistema.", text: "O mesmo painel administra o Comandiva e o Tecnocel, com cadastro, mensalidade e suporte de cada um. Ele pode ser instalado no computador e no celular." },
          { head: "Mercado Pago como única cobrança automática.", text: "O cadastro de outras processadoras existe no painel, mas só o Mercado Pago tem cobrança automática implementada." },
          { head: "Nota fiscal removida.", text: "A emissão de NFC-e foi retirada do produto em 7 de outubro de 2026 e não está nos planos." },
        ],
      },
      {
        id: "funcionamento",
        title: "Como funciona",
        items: [
          { head: "Cardápio e checkout.", text: "O cardápio público filtra as categorias por horário (almoço e jantar), com o fuso de Fortaleza calculado no servidor. No checkout, o endereço é conferido contra as rotas de entrega, e o pedido é recusado se não bater." },
          { head: "Pix com confirmação automática.", text: "O Mercado Pago avisa o servidor por webhook. O servidor exige a assinatura do aviso e consulta o status do pagamento na API do próprio Mercado Pago antes de atualizar o pedido. Cada aviso é registrado uma vez só, por uma restrição de unicidade no banco, e uma falha de processamento devolve erro para o Mercado Pago reenviar. O restaurante também pode cadastrar uma chave Pix fixa, sem confirmação automática." },
          { head: "Status do pedido.", text: "O pedido nasce aguardando aceite e segue por aceito, em preparo, saída para entrega ou pronto para retirada, e concluído. Pode ser cancelado enquanto está aguardando, aceito ou em preparo. Toda mudança fica num histórico, e o cliente acompanha o pedido com o código e o telefone usados no checkout." },
          { head: "Painel da cozinha.", text: "A equipe aceita, prepara e entrega por um quadro de pedidos. Uma barra de tempo muda de verde para laranja e vermelho conforme o pedido espera, com limites configuráveis para a espera pelo aceite e para a produção. O comprovante sai em layout estreito, de até 80 mm, próprio para impressora térmica." },
          { head: "Cozinha na TV.", text: "A fila também abre numa tela própria para televisão, com letra proporcional à tela. O aparelho entra com um código liberado no Painel Master, sem senha de funcionário, e pode ser revogado. A equipe marca o pedido como pronto por um teclado." },
          { head: "Alertas de erro.", text: "Erro interno real do servidor e falha nos webhooks de pagamento geram um alerta para o dono, no máximo um do mesmo tipo a cada dez minutos. Antes do envio, o texto passa por uma limpeza que remove chaves, senhas e parâmetros de consultas." },
        ],
      },
      {
        id: "evidencia",
        title: "Evidência",
        items: [
          { text: "São 50 migrations SQL no app e 22 no Painel Master. A stack é React 19, Express, tRPC 11, Drizzle ORM sobre MySQL, Vite 7 e TypeScript." },
          { text: "Esta página não traz números de uso, de clientes nem de faturamento. Só afirma o que dá para conferir no código." },
        ],
      },
      {
        id: "falta",
        title: "O que ainda falta",
        items: [
          { head: "Cozinha na TV em uso.", text: "O recurso está publicado, mas ainda falta homologar o aparelho de TV antes de liberar para os restaurantes." },
          { head: "Impressão automática.", text: "A fila de impressão e a confirmação de impressão existem, mas a impressão física depende de um componente local no computador do restaurante, descrito como próximo passo." },
          { head: "Confirmação de telefone.", text: "A estrutura está pronta. Falta integrar um provedor oficial de SMS ou WhatsApp; até lá, o checkout pede que o cliente confirme os dados encontrados." },
          { head: "Cadastro de restaurantes.", text: "O provisionamento automático não funciona dentro do contêiner do Master, então o cadastro segue manual até o volume justificar automatizar." },
        ],
      },
    ],
  },
  // Casos curtos (problema, como resolve, resultado), escritos em 2026-12-01 a partir do info.md de cada sistema em
  // Portfolio-material/ e do README do repositório. Onde não há número de uso, não aparece número de uso.
  agropulso: {
    facts: [
      { label: "Tipo", value: "Caderno de campo digital (PWA)" },
      { label: "Stack", value: "JavaScript, TypeScript, SQLite (sql.js), IndexedDB, service worker" },
      { label: "Dados", value: "Só no aparelho de quem usa, sem servidor" },
    ],
    sections: [
      {
        id: "problema",
        title: "Problema",
        items: [
          { text: "O pequeno produtor rural anota custos, colheitas e vendas no caderno, ou nem anota, e só descobre no fim da safra se ela deu resultado." },
        ],
      },
      {
        id: "solucao",
        title: "Como resolve",
        items: [
          { head: "Safra acompanhada enquanto acontece.", text: "Despesas, dias de trabalho, atividades de campo com foto, colheitas, vendas e recebimentos ficam ligados à safra. O painel mostra o resultado parcial, quanto já foi recebido e quanto falta receber, e avisa quando uma venda passa de 30 dias sem pagamento." },
          { head: "Funciona sem internet.", text: "Depois de aberto uma vez, o app carrega e grava sem rede: os arquivos ficam no cache do service worker e os dados num banco SQLite que roda no navegador. Só a previsão do tempo e o mapa precisam de internet." },
          { head: "Relatórios e cópia de segurança.", text: "Relatório da safra e de mão de obra em PDF e CSV, e exportação de todos os dados num arquivo, com opção de senha." },
        ],
      },
      {
        id: "resultado",
        title: "Resultado",
        items: [
          { text: "Publicado em agropulso.mmsystem.tech. Ainda não há números de uso: nenhum produtor real usou o app até agora." },
        ],
      },
    ],
  },
  "dashboard-universal": {
    facts: [
      { label: "Tipo", value: "Gerador de dashboards para Windows" },
      { label: "Stack", value: "TypeScript, React, Fastify, SQLite, Electron" },
      { label: "Dados", value: "Processados no próprio computador" },
    ],
    sections: [
      {
        id: "problema",
        title: "Problema",
        items: [
          { text: "Montar relatórios a partir de planilhas e de arquivos de campo tomava horas na rotina de relatórios de endemias." },
        ],
      },
      {
        id: "solucao",
        title: "Como resolve",
        items: [
          { head: "Do arquivo ao painel.", text: "Lê CSV, Excel, Word e PDF com tabelas, JSON, GeoJSON, KML e KMZ. Reconhece o tipo de cada coluna e monta os gráficos sozinho, com filtro por clique e mapa." },
          { head: "Gráficos que se explicam.", text: "O sistema escolhe o gráfico conforme os dados, mostra o motivo da escolha e destaca a conclusão calculada, como o maior valor, o pico ou a variação." },
          { head: "Relatório pronto.", text: "O PDF sai com capa, resumo, gráficos, origem do arquivo e critérios de cálculo. Também dá para exportar os dados para Excel." },
          { head: "Qualidade dos dados.", text: "\"Sem dado\" é tratado diferente de zero, e linhas duplicadas são apontadas antes de virarem número no relatório." },
          { head: "Sem servidor.", text: "Tudo roda no próprio computador. O painel sai como um único arquivo .html, em PDF ou em CSV, e o instalador para Windows confere cada atualização por SHA-256." },
        ],
      },
      {
        id: "resultado",
        title: "Resultado",
        items: [
          { text: "Versão 0.10.0, com instalador para Windows que avisa quando há atualização. Ainda não há números de uso." },
        ],
      },
    ],
  },
  tecnocel: {
    facts: [
      { label: "Tipo", value: "Gestão para lojas de celular" },
      { label: "Stack", value: "PHP, Laravel, Livewire, PostgreSQL" },
      { label: "Modelo", value: "Várias lojas, dados isolados no banco" },
      { label: "Versão anterior", value: "Reparo360" },
    ],
    sections: [
      {
        id: "problema",
        title: "Problema",
        items: [
          { text: "Loja de celular que vende e conserta costuma controlar ordens de serviço, orçamentos, fiado e caixa em caderno ou planilha, e perde prazo, dinheiro e histórico de garantia." },
        ],
      },
      {
        id: "solucao",
        title: "Como resolve",
        items: [
          { head: "Ordem de serviço de ponta a ponta.", text: "Abertura com o aparelho e o defeito, diagnóstico, orçamento com a aprovação registrada (canal, quem aprovou e versão), conserto e entrega com termo de garantia em PDF, com a logo da loja." },
          { head: "Entrada do aparelho documentada.", text: "Até quatro fotos já na abertura, comprovante em PDF com a assinatura do cliente na tela e etiqueta opcional com QR Code, que abre a ordem pela câmera." },
          { head: "O cliente acompanha o conserto.", text: "Um link mostra o andamento da ordem de serviço, sem login e sem expor dados pessoais." },
          { head: "Balcão no mesmo sistema.", text: "Vendas, estoque por livro de movimentos com foto do item e baixa da peça usada no conserto, Pix com QR Code do valor, cartão e dinheiro, e fiado com recebimentos parciais e aviso ao dono quando o pagamento atrasa." },
          { head: "Uma loja não vê a outra.", text: "O isolamento entre lojas é feito no próprio banco, com Row Level Security, além de permissões por papel e autenticação em dois fatores." },
          { head: "Lojas administradas num só lugar.", text: "O cadastro das lojas, a mensalidade e o suporte ficam no mesmo Painel Master que atende o Comandiva." },
          { head: "Evolução do Reparo360.", text: "Parte das regras da ordem de serviço e do orçamento veio do Reparo360. O Tecnocel refaz o sistema como produto para várias lojas." },
        ],
      },
      {
        id: "resultado",
        title: "Resultado",
        items: [
          { text: "Em uso por um cliente. Por privacidade, esta página não identifica a loja nem mostra dados dela." },
          { text: "Ainda faltam a conta oficial do WhatsApp para os avisos automáticos e a validação jurídica dos termos." },
        ],
      },
    ],
  },
  // Escrito em 2026-12-23 a partir do histórico e das decisões do repositório SolarClub.
  solarclub: {
    facts: [
      { label: "Tipo", value: "Gestão para empresas de energia solar" },
      { label: "Stack", value: "Go, PostgreSQL, Vue, TypeScript" },
      { label: "Modelo", value: "Várias empresas, dados isolados no banco" },
      { label: "Situação", value: "Em desenvolvimento, com dados fictícios" },
    ],
    sections: [
      {
        id: "problema",
        title: "Problema",
        items: [
          { text: "Vender e instalar energia solar passa por muitas mãos: vendedor, engenharia, equipe de campo e pós-venda. Com a informação espalhada entre planilhas e conversas, o combinado na venda se perde até a instalação, e o cliente fica sem saber em que pé está o projeto." },
        ],
      },
      {
        id: "solucao",
        title: "Como resolve",
        items: [
          { head: "Da oportunidade ao projeto.", text: "O vendedor acompanha clientes, tarefas e propostas. A proposta enviada não muda mais, e o aceite cria o projeto com os mesmos itens e valores." },
          { head: "Engenharia e campo.", text: "O projeto reúne vistoria com fotos, pendências, protocolo com a distribuidora, checklist, agenda da equipe e os equipamentos com número de série." },
          { head: "Portal do cliente.", text: "O cliente final vê o projeto, baixa documentos, abre chamados com foto, acompanha as visitas e avalia o atendimento." },
          { head: "Cada um vê só o que deve.", text: "Uma empresa não acessa os dados de outra, com isolamento feito no próprio banco. Dentro da empresa, o técnico vê só os projetos dele, sem valores." },
        ],
      },
      {
        id: "resultado",
        title: "Resultado",
        items: [
          { text: "O caminho completo, da venda ao pós-venda, já funciona numa demonstração com dados fictícios. Ainda não foi publicado e nenhuma empresa usa." },
          { text: "Faltam definir o nome comercial, validar as regras com empresas do setor e preparar a hospedagem." },
        ],
      },
    ],
  },
  // Escrito em 2026-12-24 a partir do README, das regras financeiras e do código do repositório Financeiro.
  financeiro: {
    facts: [
      { label: "Tipo", value: "Gestão financeira pessoal" },
      { label: "Stack", value: "Python, Django, PostgreSQL" },
      { label: "Onde roda", value: "No computador ou em servidor próprio" },
      { label: "Dados", value: "Ficam com quem usa" },
    ],
    sections: [
      {
        id: "problema",
        title: "Problema",
        items: [
          { text: "O saldo da conta engana: parte dele já tem destino em contas a vencer, faturas do cartão e reservas. Sem juntar tudo, é fácil gastar um dinheiro que já estava comprometido." },
        ],
      },
      {
        id: "solucao",
        title: "Como resolve",
        items: [
          { head: "Livre para gastar.", text: "Desconta do saldo as contas, as faturas, o orçamento essencial e o que está reservado, e mostra cada parte da conta." },
          { head: "Cartões sem contar em dobro.", text: "Controla compras, parcelas e faturas, e simula a antecipação de parcelas." },
          { head: "Orçamento e objetivos.", text: "Limite por categoria com aviso escrito quando passa, previsão até o próximo recebimento, reserva de emergência e metas." },
          { head: "Família e relatórios.", text: "Divide contas e reembolsos, importa extratos com prévia e gera relatórios em PDF, Excel e CSV." },
          { head: "Privacidade.", text: "No Windows, responde só no próprio computador; em servidor, exige HTTPS. Comprovantes e cópias de segurança são criptografados, e o sistema não pede senha de banco." },
        ],
      },
      {
        id: "resultado",
        title: "Resultado",
        items: [
          { text: "O código está público no GitHub, com instalador para Windows e um ambiente de demonstração separado. As telas desta página usam dados fictícios." },
        ],
      },
    ],
  },
};
