import { useEffect, useState } from "react";
import { withBase } from "../lib/base";
import { formatDayBR } from "../shared/prazos";
import { ApiError, request, type Resumo, type ResumoDeadline } from "./api";
import { Notice } from "./ui";

/**
 * Primeira tela do painel: o que chegou e o que vence primeiro. Só leitura; os dados vêm de GET /resumo, que usa a
 * mesma sessão das outras telas e não expõe e-mail, WhatsApp nem a mensagem dos contatos.
 */
const PATH_LABEL: Record<string, string> = { "/": "Início", "/sistemas": "Sistemas", "/projetos": "Projetos", "/contato": "Falar comigo", "/faq": "Perguntas", "/privacidade": "Privacidade", "/termos": "Termos" };
const DEADLINE_LABEL: Record<ResumoDeadline["kind"], string> = { copy: "Cópia no Telegram", data_request: "Pedido de dados" };
const formatDay = (day: string) => day.split("-").reverse().join("/");
const contactLink = (id: number) => `${withBase("/admin/contatos")}#contato-${id}`;

export default function ResumoPage() {
  const [data, setData] = useState<Resumo | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    request<Resumo>("GET", "/resumo")
      .then(result => { if (live) setData(result); })
      .catch(e => { if (live) setError(e instanceof ApiError ? e.message : "Não foi possível carregar o resumo."); });
    return () => { live = false; };
  }, []);

  if (error) {
    return (
      <>
        <h1 className="h2">Resumo</h1>
        <Notice kind="error">{error}</Notice>
      </>
    );
  }
  if (!data) return <p role="status" className="text-ink-soft">Carregando…</p>;

  const peak = Math.max(1, ...data.visits.byDay.map(day => day.views));
  const hasVisits = data.visits.total > 0;

  return (
    <>
      <h1 className="h2">Resumo</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">O que precisa de atenção hoje: contatos novos, prazos dos compromissos da Política e o movimento do site na última semana.</p>

      <section className="mt-8" aria-labelledby="resumo-novos">
        <h2 id="resumo-novos" className="h3">Contatos novos</h2>
        {data.newLeads.count === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">Nenhum contato novo. Quando alguém enviar o formulário, ele aparece aqui e no seu Telegram.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-ink-soft">
              {data.newLeads.count === 1 ? "1 contato ainda não tratado." : `${data.newLeads.count} contatos ainda não tratados.`}
            </p>
            <ul className="mt-3 grid gap-2">
              {data.newLeads.items.map(item => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-m border border-line px-4 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{item.name}</span>
                    <span className="ml-2 text-ink-soft">Contato #{item.id} · {formatDayBR(item.createdAt)}</span>
                  </span>
                  <a href={contactLink(item.id)} className="font-semibold text-accent underline underline-offset-2">Abrir contato</a>
                </li>
              ))}
            </ul>
            {data.newLeads.count > data.newLeads.items.length && (
              <p className="mt-3 text-sm">
                <a href={withBase("/admin/contatos")} className="font-semibold text-accent underline underline-offset-2">Ver todos os contatos</a>
              </p>
            )}
          </>
        )}
      </section>

      <section className="mt-10" aria-labelledby="resumo-prazos">
        <h2 id="resumo-prazos" className="h3">Prazos da semana</h2>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">Cópia do contato no Telegram (12 meses) e pedido de dados (15 dias) vencendo nos próximos 7 dias ou já vencidos.</p>
        {data.deadlines.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">Nenhum prazo nos próximos 7 dias.</p>
        ) : (
          <table className="mt-3 w-full max-w-2xl text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th scope="col" className="py-2 pr-4 font-medium">Compromisso</th>
                <th scope="col" className="py-2 pr-4 font-medium">Contato</th>
                <th scope="col" className="py-2 pr-4 font-medium">Prazo</th>
                <th scope="col" className="py-2 font-medium">Situação</th>
              </tr>
            </thead>
            <tbody>
              {data.deadlines.map(deadline => (
                <tr key={`${deadline.kind}-${deadline.leadId}`} className="border-b border-line">
                  <td className="py-2 pr-4">{DEADLINE_LABEL[deadline.kind]}</td>
                  <td className="py-2 pr-4"><a href={contactLink(deadline.leadId)} className="font-semibold text-accent underline underline-offset-2">#{deadline.leadId} {deadline.name}</a></td>
                  <td className="py-2 pr-4 tabular-nums">{formatDayBR(deadline.deadline)}</td>
                  <td className="py-2">{deadline.overdue ? <strong className="font-semibold text-[#fda29b]">Vencido</strong> : "Vence em breve"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-10" aria-labelledby="resumo-visitas">
        <h2 id="resumo-visitas" className="h3">Visitas dos últimos 7 dias</h2>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">Contagem de visualizações, não de pessoas: o site não usa cookie nem identificador e ignora robôs conhecidos.</p>
        <p className="mt-4 font-display text-4xl font-bold tabular-nums">{data.visits.total.toLocaleString("pt-BR")} <span className="text-base font-medium text-ink-soft">visualizações</span></p>
        {!hasVisits ? (
          <p className="mt-3 text-sm text-ink-soft">Ainda não há visitas contadas nos últimos 7 dias.</p>
        ) : (
          <table className="mt-4 w-full max-w-xl text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th scope="col" className="py-2 pr-4 font-medium">Dia</th>
                <th scope="col" className="py-2 font-medium">Visualizações</th>
              </tr>
            </thead>
            <tbody>
              {data.visits.byDay.map(row => (
                <tr key={row.day} className="border-b border-line">
                  <td className="py-2 pr-4 tabular-nums">{formatDay(row.day)}</td>
                  <td className="py-2">
                    <span className="inline-flex w-full items-center gap-3">
                      <span aria-hidden="true" className="block h-2 rounded-s bg-accent-strong" style={{ width: `${row.views === 0 ? 0 : Math.max(2, Math.round((row.views / peak) * 70))}%` }} />
                      <span className="tabular-nums">{row.views.toLocaleString("pt-BR")}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-10" aria-labelledby="resumo-paginas">
        <h2 id="resumo-paginas" className="h3">Páginas mais vistas</h2>
        {data.visits.topPages.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">Ainda não há páginas contadas nos últimos 7 dias.</p>
        ) : (
          <table className="mt-3 w-full max-w-xl text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th scope="col" className="py-2 pr-4 font-medium">Página</th>
                <th scope="col" className="py-2 text-right font-medium">Visualizações</th>
              </tr>
            </thead>
            <tbody>
              {data.visits.topPages.map(row => (
                <tr key={row.path} className="border-b border-line">
                  <td className="py-2 pr-4">
                    {PATH_LABEL[row.path] ?? <span className="break-all">{row.path}</span>}
                    {PATH_LABEL[row.path] && row.path !== "/" && <span className="ml-2 text-ink-soft">{row.path}</span>}
                  </td>
                  <td className="py-2 text-right tabular-nums">{row.views.toLocaleString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
