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
          { head: "Alertas de erro.", text: "Erro interno real do servidor e falha nos webhooks de pagamento geram um alerta para o dono, no máximo um do mesmo tipo a cada dez minutos. Antes do envio, o texto passa por uma limpeza que remove chaves, senhas e parâmetros de consultas." },
        ],
      },
      {
        id: "evidencia",
        title: "Evidência",
        items: [
          { text: "O app dos restaurantes tem 96 arquivos de teste, com 549 casos declarados. O Painel Master tem 49 arquivos e 419 casos. A contagem foi feita lendo o repositório, não executando a suíte." },
          { text: "São 47 migrations SQL no app e 16 no Painel Master. A stack é React 19, Express, tRPC 11, Drizzle ORM sobre MySQL, Vite 7 e TypeScript." },
          { text: "Esta página não traz números de uso, de clientes nem de faturamento. Só afirma o que dá para conferir no código." },
        ],
      },
      {
        id: "falta",
        title: "O que ainda falta",
        items: [
          { head: "Impressão automática.", text: "A fila de impressão e a confirmação de impressão existem, mas a impressão física depende de um componente local no computador do restaurante, descrito como próximo passo." },
          { head: "Confirmação de telefone.", text: "A estrutura está pronta. Falta integrar um provedor oficial de SMS ou WhatsApp; até lá, o checkout pede que o cliente confirme os dados encontrados." },
          { head: "Cadastro de restaurantes.", text: "O provisionamento automático não funciona dentro do contêiner do Master, então o cadastro segue manual até o volume justificar automatizar." },
        ],
      },
    ],
  },
};
