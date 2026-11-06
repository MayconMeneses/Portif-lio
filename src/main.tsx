import { BASE } from "./lib/base";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./cine.css";
import { Router } from "wouter";
import App from "./App.tsx";

// Marca que há JavaScript: só então as entradas na rolagem escondem o conteúdo antes de aparecer.
document.documentElement.classList.add("js");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Rotas internas ("/privacidade") ficam sob o prefixo do site, a mesma base do Vite. */}
    <Router base={BASE}>
      <App />
    </Router>
  </StrictMode>,
);
