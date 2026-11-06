import { Link } from "wouter";
import { usePageMeta } from "../lib/seo";

export default function NotFound() {
  usePageMeta("/404", undefined);
  return (
    <section>
      <h1 className="h1">Página não encontrada</h1>
      <p className="lead mt-4">O endereço não existe ou a página foi movida.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-primary">Voltar ao início</Link>
        <Link href="/sistemas" className="btn btn-ghost">Ver sistemas</Link>
      </div>
    </section>
  );
}
