import type { ReactNode } from "react";
import { Link } from "wouter";
import { COMPANY } from "../data/company";
import { PAGE_META, usePageMeta } from "../lib/seo";

type Qa = { q: string; a: ReactNode };

/** Respostas do próprio dono (2026-11-06). Não acrescentar preço, prazo ou garantia que ele não tenha dito. */
const ITEMS: Qa[] = [
  { q: `O que é a ${COMPANY.brand}?`, a: <p>É o nome que dei à minha marca, a identificação sob a qual desenvolvo e ofereço os meus sistemas.</p> },
  {
    q: "Como peço um orçamento ou uma conversa?",
    a: <p>Pelo <Link href="/contato">formulário de contato</Link> ou clicando nos <Link href="/projetos">projetos</Link> e <Link href="/sistemas">sistemas</Link> já disponíveis aqui no site.</p>,
  },
  { q: "Em que estágio estão os sistemas e eles estão à venda?", a: <p>Comandiva, Tecnocel, AgroPulso e Dashboard Universal estão finalizados no ponto de uso. Todos estão à venda.</p> },
  { q: "Como funciona a cobrança?", a: <p>Varia de sistema para sistema. Os valores e as condições são combinados diretamente, depois do contato.</p> },
  { q: "O Comandiva funciona com a internet instável?", a: <p>Sim. O Comandiva funciona mesmo com instabilidade na conexão.</p> },
  { q: "Você atende fora do Ceará?", a: <p>Sim. Atendo em home office, de forma remota.</p> },
  { q: "Quanto tempo leva para você responder?", a: <p>Respondo em até 3 dias úteis, dependendo da rotina do dia a dia.</p> },
  {
    q: "Como peço a exclusão dos meus dados?",
    a: <p>Pelo <Link href="/contato">formulário de contato</Link>, escrevendo que se trata de um pedido sobre dados pessoais. Veja também a <Link href="/privacidade">Política de Privacidade</Link>.</p>,
  },
  { q: "Os sistemas são seus ou feitos sob encomenda?", a: <p>Os sistemas são meus, e também faço sistemas sob encomenda.</p> },
];

export default function Faq() {
  usePageMeta("/faq", PAGE_META["/faq"]);
  return (
    <article className="doc max-w-2xl">
      <h1 className="h1">Perguntas frequentes</h1>
      <p className="lead mt-4">As dúvidas mais comuns antes de entrar em contato.</p>
      {ITEMS.map(item => (
        <section key={item.q}>
          <h2>{item.q}</h2>
          {item.a}
        </section>
      ))}
      <p className="mt-10">Não encontrou o que procurava? <Link href="/contato" className="underline underline-offset-4">Fale comigo</Link>.</p>
    </article>
  );
}
