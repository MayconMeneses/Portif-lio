import { useCallback, useEffect, useState } from "react";
import { ApiError, request, type Lead, type LeadStatus } from "./api";
import { Button, ConfirmDialog, Notice } from "./ui";
import { copyDeadline, dataRequestDeadline, formatDayBR } from "../shared/prazos";

const STATUS_LABEL: Record<LeadStatus, string> = { new: "Novo", in_progress: "Em andamento", answered: "Respondido", archived: "Arquivado" };
const STATUSES = Object.keys(STATUS_LABEL) as LeadStatus[];
const PAGE = 50;

/** Link do WhatsApp só com dígitos; número brasileiro sem DDI (10 ou 11 dígitos) ganha o 55. */
function whatsappLink(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
}
const formatDate = (ms: number) => new Date(ms).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

export default function Leads() {
  const [filter, setFilter] = useState<LeadStatus | "">("");
  const [rows, setRows] = useState<Lead[]>([]);
  const [counts, setCounts] = useState<Record<LeadStatus, number> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const load = useCallback(async (beforeId?: number) => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ ...(filter ? { status: filter } : {}), ...(beforeId ? { beforeId: String(beforeId) } : {}) }).toString();
      const data = await request<{ leads: Lead[]; counts: Record<LeadStatus, number> }>("GET", `/leads${query ? `?${query}` : ""}`);
      setRows(previous => (beforeId ? [...previous, ...data.leads] : data.leads));
      setCounts(data.counts);
      setHasMore(data.leads.length === PAGE);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof ApiError ? e.message : "Não foi possível carregar." });
    } finally {
      setLoading(false);
    }
  }, [filter]);
  useEffect(() => { void load(); }, [load]);
  // Link do Resumo: /contatos#contato-N abre a tela já no contato. Os novos ficam no topo (ordem por id), então ele
  // está na primeira página; se não estiver, a tela continua funcionando normalmente.
  useEffect(() => {
    if (loading) return;
    const target = window.location.hash.match(/^#contato-(\d+)$/)?.[1];
    if (target) document.getElementById(`contato-${target}`)?.scrollIntoView({ block: "start" });
  }, [rows, loading]);

  const fail = (e: unknown) => setMessage({ kind: "error", text: e instanceof ApiError ? e.message : "Não foi possível concluir a ação." });
  const setStatus = (lead: Lead, status: LeadStatus) => {
    setMessage(null);
    request("POST", `/leads/${lead.id}/status`, { status }).then(() => load()).catch(fail);
  };
  const markCopyDeleted = (lead: Lead) => {
    setMessage(null);
    request("POST", `/leads/${lead.id}/copy-deleted`, {}).then(() => load()).catch(fail);
  };
  const setDataRequest = (lead: Lead, on: boolean) => {
    setMessage(null);
    request("POST", `/leads/${lead.id}/data-request`, { on }).then(() => load()).catch(fail);
  };
  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await request("DELETE", `/leads/${toDelete.id}`);
      setMessage({ kind: "ok", text: "Contato excluído." });
      setToDelete(null);
      await load();
    } catch (e) {
      setToDelete(null);
      fail(e);
    } finally {
      setDeleting(false);
    }
  };
  const total = counts ? STATUSES.reduce((sum, status) => sum + counts[status], 0) : 0;

  return (
    <>
      <h1 className="h2">Contatos do site</h1>
      <p className="mt-2 text-sm text-ink-soft">Mensagens enviadas pelo formulário. São apagadas sozinhas depois de 12 meses.</p>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
        <Button variant={filter === "" ? "primary" : "outline"} aria-pressed={filter === ""} onClick={() => setFilter("")}>Todos{counts ? ` (${total})` : ""}</Button>
        {STATUSES.map(status => (
          <Button key={status} variant={filter === status ? "primary" : "outline"} aria-pressed={filter === status} onClick={() => setFilter(status)}>
            {STATUS_LABEL[status]}{counts ? ` (${counts[status]})` : ""}
          </Button>
        ))}
      </div>

      {message && <Notice kind={message.kind}>{message.text}</Notice>}

      <div className="mt-5 grid gap-3">
        {loading && rows.length === 0 && <p className="text-sm text-ink-soft">Carregando…</p>}
        {!loading && rows.length === 0 && (
          <p className="rounded-m border border-line p-6 text-sm text-ink-soft">
            {filter ? "Nenhum contato com este status." : "Nenhum contato recebido ainda. Quando alguém enviar o formulário do site, ele aparece aqui e no seu Telegram."}
          </p>
        )}
        {rows.map(lead => {
          const wa = lead.whatsapp ? whatsappLink(lead.whatsapp) : null;
          return (
            <article key={lead.id} id={`contato-${lead.id}`} className="rounded-m border border-line bg-bg-raised p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">{lead.name}</h2>
                  <p className="mt-0.5 text-xs text-ink-soft">Contato #{lead.id} · {formatDate(lead.createdAt)}</p>
                </div>
                <label className="flex items-center gap-2 text-sm text-ink-soft">
                  Status
                  <select value={lead.status} onChange={e => setStatus(lead, e.target.value as LeadStatus)} className="field !min-h-11 !w-auto">
                    {STATUSES.map(status => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
                  </select>
                </label>
              </div>
              <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                <a href={`mailto:${lead.email}`} className="font-semibold text-accent underline underline-offset-2">{lead.email}</a>
                {lead.whatsapp && (wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent underline underline-offset-2">WhatsApp {lead.whatsapp}<span className="sr-only"> (abre em nova aba)</span></a> : <span className="text-ink-soft">WhatsApp {lead.whatsapp}</span>)}
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6">{lead.message}</p>
              {/* Compromissos da Política: o servidor avisa no Telegram 1 semana antes de cada prazo (server/reminders.ts). */}
              <div className="mt-4 grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="font-semibold">Cópia no Telegram</p>
                  {lead.telegramConsent === false ? (
                    <p className="mt-1 text-ink-soft">Não autorizada pela pessoa: o Telegram recebeu só o aviso, sem dados. Nada a apagar.</p>
                  ) : lead.telegramCopyDeletedAt ? (
                    <p className="mt-1 text-ink-soft">Apagada em {formatDayBR(lead.telegramCopyDeletedAt)}.</p>
                  ) : (
                    <>
                      <p className="mt-1 text-ink-soft">Apagar até {formatDayBR(copyDeadline(lead.createdAt))}. No Telegram, procure por &quot;Contato #{lead.id}&quot;. O site avisa 7 dias antes.</p>
                      <Button className="mt-2" onClick={() => markCopyDeleted(lead)}>Já apaguei</Button>
                    </>
                  )}
                </div>
                <div>
                  <p className="font-semibold">Pedido de dados</p>
                  {lead.dataRequestAt ? (
                    <>
                      <p className="mt-1 text-ink-soft">
                        {lead.status === "answered" || lead.status === "archived"
                          ? "Respondido."
                          : Date.now() > dataRequestDeadline(lead.createdAt)
                            ? `Prazo vencido em ${formatDayBR(dataRequestDeadline(lead.createdAt))}. Responda e mude o status para Respondido.`
                            : `Responder até ${formatDayBR(dataRequestDeadline(lead.createdAt))} e mudar o status para Respondido. O site avisa no 8º dia.`}
                      </p>
                      <Button className="mt-2" onClick={() => setDataRequest(lead, false)}>Não é pedido de dados</Button>
                    </>
                  ) : (
                    <>
                      <p className="mt-1 text-ink-soft">Se a pessoa pediu acesso, correção ou exclusão dos próprios dados, marque para contar o prazo de 15 dias.</p>
                      <Button className="mt-2" onClick={() => setDataRequest(lead, true)}>Marcar como pedido de dados</Button>
                    </>
                  )}
                </div>
              </div>
              <div className="mt-3 flex justify-end"><Button variant="ghost" className="text-[#fda29b]" onClick={() => setToDelete(lead)}>Excluir</Button></div>
            </article>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-4">
          <Button disabled={loading} onClick={() => { const last = rows[rows.length - 1]; if (last) void load(last.id); }}>{loading ? "Carregando…" : "Mostrar contatos mais antigos"}</Button>
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Excluir este contato?"
        description={toDelete ? `O contato de ${toDelete.name} será apagado do banco do site para sempre (use para pedidos de exclusão). Não dá para desfazer.${toDelete.telegramConsent === false ? "" : " Apague também a cópia que foi para o seu Telegram: ela não é removida daqui."}` : ""}
        confirmLabel="Excluir"
        pending={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
