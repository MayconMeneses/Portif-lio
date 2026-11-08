import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, Redirect, Route, Switch, useRoute } from "wouter";
import { ApiError, request } from "./api";
import Leads from "./Leads";
import Projects from "./Projects";
import ResumoPage from "./Resumo";
import StatsPage from "./Stats";
import ThemePage from "./Theme";
import { Button, Field, inputClass, Notice } from "./ui";

type Session = { state: "loading" } | { state: "out" } | { state: "in"; email: string };

function Login({ onLogin }: { onLogin: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await request<{ admin: { email: string } }>("POST", "/login", { email, password });
      setPassword("");
      onLogin(result.admin.email);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não foi possível entrar agora.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-sm px-4 py-20">
      <h1 className="h2">Painel do site</h1>
      <p className="mt-2 text-sm text-ink-soft">Acesso só para quem cuida do site da MM System Creator.</p>
      <form onSubmit={submit} className="mt-8 grid gap-5">
        {error && <Notice kind="error">{error}</Notice>}
        <Field label="E-mail"><input className={inputClass} type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Field label="Senha"><input className={inputClass} type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></Field>
        <Button type="submit" variant="primary" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</Button>
      </form>
    </main>
  );
}

function NavLink({ to, label }: { to: string; label: string }) {
  const [active] = useRoute(to);
  return (
    <Link href={to} aria-current={active ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-s px-3 text-sm font-semibold ${active ? "text-ink underline decoration-accent decoration-2 underline-offset-8" : "text-ink-soft hover:text-ink"}`}>
      {label}
    </Link>
  );
}

export default function App() {
  const [session, setSession] = useState<Session>({ state: "loading" });
  useEffect(() => {
    document.title = "Painel do site | MM System Creator";
    request<{ admin: { email: string } }>("GET", "/me").then(r => setSession({ state: "in", email: r.admin.email })).catch(() => setSession({ state: "out" }));
  }, []);
  const logout = useCallback(async () => {
    await request("POST", "/logout", {}).catch(() => undefined);
    setSession({ state: "out" });
  }, []);

  if (session.state === "loading") return <p role="status" className="p-8 text-ink-soft">Carregando…</p>;
  if (session.state === "out") return <Login onLogin={email => setSession({ state: "in", email })} />;
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2">
          <nav aria-label="Painel" className="flex flex-wrap items-center gap-1">
            <span className="mr-3 font-display text-sm font-semibold">Painel do site</span>
            <NavLink to="/resumo" label="Resumo" />
            <NavLink to="/contatos" label="Contatos" />
            <NavLink to="/vitrine" label="Vitrine" />
            <NavLink to="/visitas" label="Visitas" />
            <NavLink to="/tema" label="Tema" />
          </nav>
          <div className="flex items-center gap-3 text-sm text-ink-soft">
            <span className="hidden sm:inline">{session.email}</span>
            <Button variant="ghost" onClick={logout}>Sair</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Switch>
          <Route path="/"><Redirect to="/resumo" /></Route>
          <Route path="/resumo" component={ResumoPage} />
          <Route path="/contatos" component={Leads} />
          <Route path="/vitrine" component={Projects} />
          <Route path="/visitas" component={StatsPage} />
          <Route path="/tema" component={ThemePage} />
          <Route><p className="text-ink-soft">Página não encontrada.</p></Route>
        </Switch>
      </main>
    </>
  );
}
