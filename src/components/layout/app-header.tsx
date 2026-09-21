import Link from "next/link";

export function AppHeader() {
  return (
    <header className="app-header">
      <div className="header-content">
        <div className="brand-group">
          <Link href="/" className="brand-logo">
            <div className="brand-icon">⚖️</div>
            <span>Plataforma Jurídica</span>
          </Link>
        </div>

        <nav className="nav-links">
          <Link href="/" className="nav-link">
            Visão Geral
          </Link>
          <Link href="/clients" className="nav-link active">
            Clientes
          </Link>
          <Link href="/clients/new" className="nav-link">
            + Novo Cliente
          </Link>
          <Link href="/api/health" className="nav-link" target="_blank" rel="noopener noreferrer">
            Status da API
          </Link>
        </nav>
      </div>
    </header>
  );
}
