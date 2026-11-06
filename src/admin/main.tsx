import { withBase } from "../lib/base";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Router } from "wouter";
import "../index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Painel sob <prefixo>/admin: as rotas internas ("/contatos") ficam abaixo dessa base. */}
    <Router base={withBase("/admin")}>
      <App />
    </Router>
  </StrictMode>,
);
