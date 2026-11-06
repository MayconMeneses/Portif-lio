import type { ReactNode } from "react";
import { Link } from "wouter";
import { COMPANY } from "../data/company";
import { PAGE_META, usePageMeta } from "../lib/seo";

const UPDATED = "6 de novembro de 2026";

type Item = { id: string; title: string; body: ReactNode };

/** Página de documento: título, data, índice por âncoras e seções numeradas. */
function DocPage({ route, title, intro, items }: { route: "/privacidade" | "/termos"; title: string; intro: ReactNode; items: Item[] }) {
  usePageMeta(route, PAGE_META[route]);
  return (
    <article className="doc max-w-2xl">
      <h1 className="h1">{title}</h1>
      <p className="mt-3 text-sm text-ink-soft">Última atualização: {UPDATED}.</p>
      <p className="mt-4">{intro}</p>

      <nav aria-label="Neste documento" className="mt-6 rounded-m border border-line-strong p-4">
        <p className="text-sm font-medium">Neste documento</p>
        <ol className="mt-2 list-decimal pl-5 text-sm">
          {items.map(item => (
            <li key={item.id}><a href={`#${item.id}`} className="inline-block py-1 underline underline-offset-4">{item.title}</a></li>
          ))}
        </ol>
      </nav>

      {items.map((item, index) => (
        <section key={item.id} aria-labelledby={item.id}>
          <h2 id={item.id} style={{ scrollMarginTop: "6rem" }}>{index + 1}. {item.title}</h2>
          {item.body}
        </section>
      ))}
    </article>
  );
}

export function Privacy() {
  const items: Item[] = [
    {
      id: "responsavel",
      title: "Quem é o responsável",
      body: (
        <p>{COMPANY.name}, {COMPANY.place}, é o responsável pelo tratamento dos dados descritos aqui (controlador, no termo da Lei Geral de Proteção de Dados, a LGPD). O único canal de contato deste site é o <Link href="/contato">formulário</Link>, inclusive para pedidos sobre os seus dados.</p>
      ),
    },
    {
      id: "dados",
      title: "Quais dados são coletados",
      body: (
        <>
          <p>Apenas o que você digita no formulário de contato:</p>
          <ul>
            <li>nome;</li>
            <li>e-mail;</li>
            <li>WhatsApp, se você quiser informar (é opcional);</li>
            <li>a mensagem.</li>
          </ul>
          <p>O site não grava o seu endereço IP junto com o contato. O IP é usado só na memória do servidor, por pouco tempo, para limitar envios e acessos repetidos em sequência e evitar abuso do site. Registros técnicos de acesso mantidos pela hospedagem podem conter o IP.</p>
        </>
      ),
    },
    {
      id: "cookies",
      title: "Cookies e medição de visitas",
      body: <p>As páginas públicas do site não usam cookies e não guardam informações no seu navegador. Para saber quais páginas são mais acessadas, o site conta quantas vezes cada página foi aberta em cada dia. Essa contagem é feita no próprio servidor do site, não usa cookies nem identificadores e não registra o seu endereço de IP, o seu aparelho nem o seu navegador, por isso não identifica você. Não há ferramenta de terceiros de medição nem de publicidade. Por isso não há banner de cookies. Se isso mudar, esta política será atualizada antes.</p>,
    },
    {
      id: "finalidade",
      title: "Para que são usados e base legal",
      body: (
        <>
          <p>Somente para responder ao seu contato e tratar o assunto que você escreveu. Não envio publicidade e não uso os dados para outra finalidade.</p>
          <p>A base legal é o seu consentimento, dado ao enviar o formulário, e a realização de procedimentos preliminares a um possível contrato, a seu pedido (LGPD, art. 7º, incisos I e V).</p>
        </>
      ),
    },
    {
      id: "compartilhamento",
      title: "Onde ficam e com quem passam",
      body: (
        <>
          <ul>
            <li><strong>Banco de dados do servidor</strong>, hospedado na Hostinger.</li>
            <li><strong>Telegram:</strong> a cada contato, uma mensagem com o conteúdo completo (nome, e-mail, WhatsApp e mensagem) é enviada ao Telegram do responsável, para que eu seja avisado. O Telegram atua como operador desse envio e pode tratar dados em servidores fora do Brasil. Eu apago essa cópia manualmente, dentro do mesmo prazo de 12 meses ou antes, se você pedir a exclusão.</li>
            <li><strong>Cópias de segurança</strong> do banco ficam no servidor e no computador do responsável. Elas podem conter o contato por até 30 dias depois de ele ser apagado do banco, até serem substituídas pela rotação normal.</li>
          </ul>
          <p>Não vendo nem repasso os seus dados a terceiros, além dos prestadores acima.</p>
        </>
      ),
    },
    {
      id: "prazo",
      title: "Por quanto tempo",
      body: <p>Os contatos são apagados do banco de dados automaticamente depois de 12 meses. Você pode pedir a exclusão antes disso. As cópias de segurança que ainda contiverem o contato são substituídas em até 30 dias.</p>,
    },
    {
      id: "seguranca",
      title: "Segurança",
      body: <p>O site é servido por conexão cifrada (HTTPS). O acesso aos contatos recebidos exige login em um painel restrito, e as cópias de segurança ficam em locais de acesso restrito ao responsável. Nenhum sistema é totalmente imune a falhas; se houver um incidente que possa afetar você, comunicarei como a lei determina.</p>,
    },
    {
      id: "direitos",
      title: "Seus direitos",
      body: (
        <>
          <p>Nos termos da LGPD, você pode pedir:</p>
          <ul>
            <li>confirmação de que existe tratamento dos seus dados e acesso a eles;</li>
            <li>correção de dados incompletos ou desatualizados;</li>
            <li>exclusão dos dados tratados com o seu consentimento;</li>
            <li>informação sobre com quem os dados foram compartilhados;</li>
            <li>revogação do consentimento.</li>
          </ul>
          <p>Use o <Link href="/contato">formulário</Link> e escreva que se trata de um pedido sobre dados pessoais. Responderei no prazo previsto em lei. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
        </>
      ),
    },
    {
      id: "menores",
      title: "Crianças e adolescentes",
      body: <p>Este site não é voltado a menores de 18 anos e não pede nenhum dado com essa finalidade.</p>,
    },
    {
      id: "alteracoes",
      title: "Alterações desta política",
      body: <p>Quando algo mudar, a data de atualização no topo desta página muda junto. A versão em vigor é sempre a publicada aqui.</p>,
    },
  ];
  return (
    <DocPage
      route="/privacidade"
      title="Política de Privacidade"
      intro="Esta política explica, em linguagem simples, quais dados o site da MM System Creator coleta, para que usa, onde guarda e como você exerce os seus direitos."
      items={items}
    />
  );
}

export function Terms() {
  const items: Item[] = [
    {
      id: "o-que-e",
      title: "O que este site é",
      body: <p>Um site de apresentação de {COMPANY.name}, com os sistemas e projetos desenvolvidos por ele. O conteúdo é informativo. Ao usar o site, você concorda com estes termos.</p>,
    },
    {
      id: "projetos",
      title: "Sobre os projetos",
      body: <p>Cada projeto mostra o estágio em que está. As descrições são resumos e podem mudar. A apresentação de um projeto não é uma oferta, um contrato nem uma garantia de funcionalidade. Condições comerciais são combinadas diretamente, depois do contato.</p>,
    },
    {
      id: "uso",
      title: "Uso adequado",
      body: <p>Use o formulário para falar de verdade com o autor. Não é permitido enviar conteúdo ilegal, ofensivo ou enganoso, nem tentar sobrecarregar, invadir ou automatizar o envio de mensagens no site.</p>,
    },
    {
      id: "links",
      title: "Links externos",
      body: <p>O site tem links para páginas de terceiros (como GitHub, LinkedIn e Instagram) e para outros endereços do próprio autor. Cada um segue as regras e a política de privacidade de quem o mantém, e o autor não controla o conteúdo deles.</p>,
    },
    {
      id: "propriedade",
      title: "Propriedade",
      body: <p>O nome, a marca e o logotipo MM System Creator, os textos e as imagens deste site pertencem ao autor. O código publicado no GitHub segue a licença indicada em cada repositório.</p>,
    },
    {
      id: "disponibilidade",
      title: "Disponibilidade",
      body: <p>O site é oferecido como está, sem garantia de funcionamento ininterrupto. Ele pode ficar fora do ar para manutenção ou por falhas da hospedagem.</p>,
    },
    {
      id: "dados",
      title: "Dados pessoais",
      body: <p>O tratamento dos dados enviados pelo formulário está descrito na <Link href="/privacidade">Política de Privacidade</Link>.</p>,
    },
    {
      id: "alteracoes",
      title: "Alterações e lei aplicável",
      body: <p>Estes termos podem ser atualizados; a data no topo indica a versão em vigor. Aplicam-se as leis brasileiras.</p>,
    },
  ];
  return (
    <DocPage
      route="/termos"
      title="Termos de Uso do Site"
      intro="Condições para usar o site da MM System Creator."
      items={items}
    />
  );
}
