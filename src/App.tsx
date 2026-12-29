import { Route, Switch } from "wouter";
import { Layout } from "./components/Layout";
import Contact from "./pages/Contact";
import Contratar from "./pages/Contratar";
import Detail from "./pages/Detail";
import Faq from "./pages/Faq";
import Home from "./pages/Home";
import { Privacy } from "./pages/legal/Privacy";
import { Terms } from "./pages/legal/Terms";
import Listing from "./pages/Listing";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/sistemas">{() => <Listing kind="system" />}</Route>
        <Route path="/projetos">{() => <Listing kind="project" />}</Route>
        <Route path="/contato" component={Contact} />
        <Route path="/contratar" component={Contratar} />
        <Route path="/faq" component={Faq} />
        <Route path="/privacidade" component={Privacy} />
        <Route path="/termos" component={Terms} />
        <Route path="/sistemas/:slug">{params => <Detail kind="system" slug={params.slug} />}</Route>
        <Route path="/projetos/:slug">{params => <Detail kind="project" slug={params.slug} />}</Route>
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}
