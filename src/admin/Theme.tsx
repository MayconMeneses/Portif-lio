import { useCallback, useEffect, useMemo, useState } from "react";
import { checkTheme, DEFAULT_THEME, FIXED, isDefaultTheme, normalizeHex, parseTheme, THEME_KEYS, THEME_LABELS, type Check, type Theme } from "../shared/theme";
import { ApiError, request } from "./api";
import { Button, ConfirmDialog, Notice } from "./ui";

type Loaded = { theme: Theme; custom: boolean; invalidStored: boolean };
type Draft = Record<keyof Theme, string>;

/** Agrupa as combinações por grupo, mantendo a ordem em que o módulo as produz. */
function groupChecks(checks: Check[]): Array<[string, Check[]]> {
  const groups = new Map<string, Check[]>();
  for (const check of checks) groups.set(check.group, [...(groups.get(check.group) ?? []), check]);
  return [...groups.entries()];
}

function ColorRow({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  const valid = normalizeHex(value);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ink">{label}</label>
      <div className="flex items-center gap-3">
        <input
          type="color"
          aria-label={`${label}: seletor de cor`}
          value={valid ?? "#000000"}
          onChange={e => onChange(e.target.value)}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-m border border-line-strong bg-transparent p-1"
        />
        <input
          id={id}
          className="field !min-h-11 w-40 font-mono"
          value={value}
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          aria-invalid={valid ? undefined : true}
          onChange={e => onChange(e.target.value)}
        />
        {!valid && <span className="text-xs text-[#fda29b]">Use o formato #rrggbb</span>}
      </div>
    </div>
  );
}

/** Amostra ao vivo: usa as cores do rascunho, só dentro desta caixa (o painel em si nunca muda de cor). */
function Preview({ theme }: { theme: Theme }) {
  return (
    <div
      aria-label="Prévia do site com as cores escolhidas"
      role="img"
      className="overflow-hidden rounded-m border border-line-strong"
      style={{ background: `linear-gradient(180deg, ${FIXED.top} 0%, ${FIXED.top} 11%, ${theme.gradientMid} 36%, ${theme.gradientDeep} 70%, ${theme.gradientEnd} 100%)`, color: FIXED.ink }}
    >
      <div className="grid gap-4 p-6">
        <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: theme.accent }}>Sistemas e projetos</p>
        <p className="font-display text-2xl font-semibold" style={{ color: FIXED.ink }}>Software feito para o seu negócio</p>
        <p className="max-w-md text-sm" style={{ color: FIXED.inkSoft }}>Texto secundário sobre o degradê escolhido, para você ver se continua fácil de ler.</p>
        <div className="rounded-m border p-4 text-sm" style={{ background: "rgba(11,18,38,.62)", borderColor: "rgba(255,255,255,.14)" }}>
          <span style={{ color: FIXED.ink }}>Cartão de projeto. </span>
          <span className="underline" style={{ color: theme.accent }}>Ver detalhes</span>
        </div>
        <span className="inline-flex min-h-11 w-fit items-center rounded-m px-5 text-sm font-semibold" style={{ background: theme.accentStrong, color: FIXED.white }}>Falar comigo</span>
      </div>
    </div>
  );
}

export default function ThemePage() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await request<Loaded>("GET", "/theme");
      setLoaded(data);
      setDraft({ ...data.theme });
      setError("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível carregar o tema.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const parsed = useMemo(() => (draft ? parseTheme(draft) : null), [draft]);
  const checks = useMemo(() => (parsed?.ok ? checkTheme(parsed.theme) : []), [parsed]);
  const failures = checks.filter(c => !c.pass);
  const unchanged = !!(loaded && parsed?.ok && THEME_KEYS.every(key => parsed.theme[key] === loaded.theme[key]));
  const canSave = !!parsed?.ok && failures.length === 0 && !unchanged && !busy;

  const set = (key: keyof Theme) => (value: string) => {
    setOk("");
    setDraft(current => (current ? { ...current, [key]: value } : current));
  };

  async function save() {
    if (!parsed?.ok) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      await request("PUT", "/theme", parsed.theme);
      setOk("Cores salvas. O site público já usa as novas cores.");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    setBusy(true);
    setError("");
    setOk("");
    try {
      await request("DELETE", "/theme");
      setConfirmReset(false);
      setOk("Cores padrão restauradas.");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível restaurar.");
    } finally {
      setBusy(false);
    }
  }

  if (!draft || !loaded) return error ? <Notice kind="error">{error}</Notice> : <p role="status" className="text-ink-soft">Carregando…</p>;

  const previewTheme = parsed?.ok ? parsed.theme : loaded.theme;
  return (
    <section aria-labelledby="tema-titulo">
      <h1 id="tema-titulo" className="h2">Cores do site</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-soft">
        Muda só o site público. O Comandiva e o Painel Master não são afetados, e este painel mantém sempre as cores padrão. O topo da página e as cores do texto são fixos: o topo combina com o fundo do logo e o texto garante a leitura.
      </p>

      {loaded.invalidStored && <Notice kind="error">O tema guardado estava inválido ou abaixo do contraste mínimo, então o site está usando as cores padrão. Salve novas cores para corrigir.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      {ok && <Notice kind="ok">{ok}</Notice>}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-5">
          {THEME_KEYS.map(key => (
            <ColorRow key={key} id={`cor-${key}`} label={THEME_LABELS[key]} value={draft[key]} onChange={set(key)} />
          ))}
          <div className="flex flex-wrap gap-3 pt-2">
            <Button variant="primary" onClick={save} disabled={!canSave}>{busy ? "Salvando…" : "Salvar cores"}</Button>
            <Button onClick={() => { setDraft({ ...loaded.theme }); setOk(""); }} disabled={unchanged || busy}>Descartar alterações</Button>
            <Button variant="ghost" onClick={() => setConfirmReset(true)} disabled={busy || (!loaded.custom && !loaded.invalidStored && isDefaultTheme(loaded.theme))}>Restaurar padrão</Button>
          </div>
          {!parsed?.ok && parsed && <p role="alert" className="text-sm text-[#fda29b]">{parsed.error}</p>}
          {parsed?.ok && failures.length > 0 && (
            <p role="alert" className="text-sm text-[#fda29b]">
              {failures.length} combinação(ões) abaixo do contraste mínimo (WCAG AA). Ajuste as cores antes de salvar: o botão fica bloqueado.
            </p>
          )}
        </div>
        <div className="grid content-start gap-4">
          <Preview theme={previewTheme} />
          <p className="text-xs text-ink-soft">Padrão: destaque {DEFAULT_THEME.accent}, botão {DEFAULT_THEME.accentStrong}.</p>
        </div>
      </div>

      <h2 className="h3 mt-10">Conferência de contraste</h2>
      <p className="mt-2 text-sm text-ink-soft">Texto precisa de pelo menos 4,5 para 1; o anel de foco do teclado, 3 para 1. O servidor refaz esta conta e recusa o que reprovar.</p>
      {checks.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">Corrija o formato das cores para ver a conferência.</p>
      ) : (
        <div className="mt-4 grid gap-6">
          {groupChecks(checks).map(([group, items]) => (
            <div key={group}>
              <h3 className="text-sm font-semibold text-ink">{group}</h3>
              <table className="mt-2 w-full text-left text-sm">
                <caption className="sr-only">{group}</caption>
                <thead className="text-xs text-ink-soft">
                  <tr><th scope="col" className="py-1 pr-3 font-medium">Onde</th><th scope="col" className="py-1 pr-3 font-medium">Razão</th><th scope="col" className="py-1 pr-3 font-medium">Mínimo</th><th scope="col" className="py-1 font-medium">Resultado</th></tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr key={item.label} className="border-t border-line">
                      <td className="py-1.5 pr-3">{item.label}</td>
                      <td className="py-1.5 pr-3 tabular-nums">{item.ratio.toFixed(2).replace(".", ",")}</td>
                      <td className="py-1.5 pr-3 tabular-nums">{String(item.min).replace(".", ",")}</td>
                      <td className={`py-1.5 font-semibold ${item.pass ? "text-ink" : "text-[#fda29b]"}`}>{item.pass ? "Passa" : "Reprova"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Restaurar as cores padrão?"
        description="O site público volta às cores originais. Suas cores personalizadas serão apagadas."
        confirmLabel="Restaurar"
        pending={busy}
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      />
    </section>
  );
}
