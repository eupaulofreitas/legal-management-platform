import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page-wrapper" id="main-content">
      <div className="ambient-glow" aria-hidden="true" />
      
      <div className="main-container">
        <section className="card" id="bootstrap-card">
          <div className="badge-wrapper">
            <span className="badge-dev" id="env-indicator">
              <span className="badge-dot" aria-hidden="true" />
              Ambiente de desenvolvimento
            </span>
          </div>

          <h1 className="title" id="platform-title">
            Legal Management Platform
          </h1>

          <p className="subtitle" id="platform-subtitle">
            Plataforma de gestão jurídica
          </p>

          <div className="divider" aria-hidden="true" />

          <div className="specs-grid" id="foundation-specs">
            <div className="spec-item">
              <span className="spec-label">Arquitetura</span>
              <span className="spec-value">Clean Architecture & Modularity</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Framework</span>
              <span className="spec-value">Next.js 16 (App Router)</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Banco Principal</span>
              <span className="spec-value">Cloud SQL (PostgreSQL + Drizzle)</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Identidade</span>
              <span className="spec-value">Firebase Authentication</span>
            </div>
          </div>

          <div className="footer-action" style={{ display: "flex", gap: "1rem", flexWrap: "wrap", justifyContent: "center" }}>
            <Link
              href="/clients"
              className="btn btn-primary"
              id="clients-module-link"
            >
              <span>Acessar Módulo de Clientes</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/api/health"
              className="health-link"
              id="health-check-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Verificar Health Check</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
