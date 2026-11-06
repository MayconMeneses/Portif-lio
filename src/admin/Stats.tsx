import { useEffect, useState } from "react";
import { ApiError, request } from "./api";
import { Button, Notice } from "./ui";

type Stats = { since: string; total: number; byDay: Array<{ day: string; views: number }>; byPath: Array<{ path: string; views: number }> };
const PERIODS = [7, 30, 90, 365] as const;
const PATH_LABEL: Record<string, string> = { "/": "Início", "/sistemas": "Sistemas", "/projetos": "Projetos", "/contato": "Falar comigo", "/faq": "Perguntas", "/privacidade": "Privacidade", "/termos": "Termos" };
const formatDay = (day: string) => day.split("-").reverse().join("/");

export default function StatsPage() {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setError("");
    request<Stats>("GET", `/stats?days=${days}`)
      .then(data => live && setStats(data))
      .catch(e => live && setError(e instanceof ApiError ? e.message : "Não foi possível carregar."));
    return () => { live = false; };
  }, [days]);
  const peak = Math.max(1, ...(stats?.byDay.map(d => d.views) ?? [1]));

  return (
    <>
      <h1 className="h2">Visitas</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">
        Quantas vezes cada página foi aberta por dia. É uma contagem de visualizações, não de pessoas: o site não usa cookie nem identificador, não grava IP e ignora robôs conhecidos, então o número é aproximado.
      </p>
      <div role="group" aria-label="Período" className="mt-6 flex flex-wrap gap-2">
        {PERIODS.map(p => (
          <Button key={p} variant={p === days ? "primary" : "outline"} aria-pressed={p === days} onClick={() => setDays(p)}>
            {p === 365 ? "12 meses" : `${p} dias`}
          </Button>
        ))}
      </div>
      {error && <div className="mt-6"><Notice kind="error">{error}</Notice></div>}
      {!stats && !error && <p role="status" className="mt-6 text-ink-soft">Carregando…</p>}
      {stats && (
        <>
          <p className="mt-8 text-sm text-ink-soft">Desde {formatDay(stats.since)}</p>
          <p className="font-display text-4xl font-bold tabular-nums">{stats.total.toLocaleString("pt-BR")} <span className="text-base font-medium text-ink-soft">visualizações</span></p>

          <h2 className="h3 mt-10">Páginas mais abertas</h2>
          {stats.byPath.length === 0 ? <p className="mt-3 text-ink-soft">Ainda não há visualizações neste período.</p> : (
            <table className="mt-3 w-full max-w-xl text-sm">
              <thead><tr className="border-b border-line text-left text-ink-soft"><th scope="col" className="py-2 pr-4 font-medium">Página</th><th scope="col" className="py-2 text-right font-medium">Visualizações</th></tr></thead>
              <tbody>
                {stats.byPath.map(row => (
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

          <h2 className="h3 mt-10">Por dia</h2>
          {stats.byDay.length === 0 ? <p className="mt-3 text-ink-soft">Sem dados.</p> : (
            <table className="mt-3 w-full max-w-xl text-sm">
              <thead><tr className="border-b border-line text-left text-ink-soft"><th scope="col" className="py-2 pr-4 font-medium">Dia</th><th scope="col" className="py-2 font-medium">Visualizações</th></tr></thead>
              <tbody>
                {[...stats.byDay].reverse().map(row => (
                  <tr key={row.day} className="border-b border-line">
                    <td className="py-2 pr-4 tabular-nums">{formatDay(row.day)}</td>
                    <td className="py-2">
                      <span className="inline-flex w-full items-center gap-3">
                        <span aria-hidden="true" className="block h-2 rounded-s bg-accent-strong" style={{ width: `${Math.max(2, Math.round((row.views / peak) * 70))}%` }} />
                        <span className="tabular-nums">{row.views.toLocaleString("pt-BR")}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}
