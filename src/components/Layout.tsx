import { withBase } from "../lib/base";
import { sendHit } from "../lib/hit";
import { useEffect, type ReactNode } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { COMPANY, SOCIAL_LINKS, companyFooter } from "../data/company";

const NAV = [
  { to: "/", label: "Início" },
  { to: "/sistemas", label: "Sistemas" },
  { to: "/projetos", label: "Projetos" },
  { to: "/contratar", label: "Contratar" },
  { to: "/contato", label: "Contato" },
] as const;

function NavLink({ to, label }: { to: string; label: string }) {
  const [active] = useRoute(to === "/" ? "/" : `${to}/*?`);
  return (
    <Link
      href={to}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-11 items-center rounded-s px-1 text-[0.78rem] font-medium sm:px-3 sm:text-base ${to === "/" ? "max-sm:hidden " : ""}${active ? "text-ink underline decoration-accent decoration-2 underline-offset-8" : "text-ink-soft hover:text-ink"}`}
    >
      {label}
    </Link>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  // Uma contagem por página aberta (inclusive a navegação interna). Só o caminho, sem cookie nem identificador.
  useEffect(() => { sendHit(location); }, [location]);
  return (
    <>
      <a href="#conteudo" className="skip">Pular para o conteúdo</a>
      <div className="scroll-progress" aria-hidden="true" />
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-x-2 px-2.5 py-3 sm:gap-x-6 sm:px-4">
          <Link href="/" className="shrink-0" aria-label={`${COMPANY.brand}, página inicial`}>
            {/* Desktop: logotipo completo em 226x96 (arquivo de 600 px, nítido em tela densa). Celular: só a marca, para o menu caber numa linha. */}
            <picture>
              <source media="(max-width: 639px)" srcSet={withBase("/img/mm-logo-icon-160.png")} />
              <img src={withBase("/img/mm-logo-header.png")} alt={COMPANY.brand} width={226} height={96} className="logo" />
            </picture>
          </Link>
          <nav aria-label="Principal" className="flex sm:gap-1">
            {NAV.map(item => <NavLink key={item.to} {...item} />)}
          </nav>
        </div>
      </header>
      {/* min-h-svh: o rodapé nasce fora da primeira tela. Sem isso, a página é curta enquanto /api/projects carrega e o rodapé, no alto, é empurrado quando os cartões chegam (CLS 0,13 a 0,25 medido). */}
      <main id="conteudo" tabIndex={-1} className="mx-auto min-h-svh max-w-5xl px-4 py-12 sm:py-16">
        {/* Troca de página: entrada curta (150 ms) para a mudança não parecer um corte seco. */}
        <div key={location} className="page-enter">{children}</div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-8 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p>{COMPANY.brand} · {companyFooter()}</p>
            <p className="mt-1 flex gap-4">
              <Link href="/faq" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink">Perguntas</Link>
              <Link href="/privacidade" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink">Privacidade</Link>
              <Link href="/termos" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink">Termos</Link>
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-1">
            {SOCIAL_LINKS.map(link => (
              <li key={link.href}>
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink">
                  {link.label}<span className="sr-only"> (abre em nova aba)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </footer>
    </>
  );
}

