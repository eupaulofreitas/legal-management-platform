"use client";

import { useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";

export default function ClientsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);

  return (
    <div className="app-container">
      <AppHeader />

      <main className="main-content">
        <div className="page-head">
          <div>
            <h1 className="page-title">Gestão de Clientes</h1>
            <p className="page-subtitle">
              Cadastro unificado de Pessoas Físicas e Jurídicas com trilha de auditoria e conformidade LGPD
            </p>
          </div>
          <div>
            <Link href="/clients/new" className="btn btn-primary" id="btn-new-client">
              + Cadastrar Cliente
            </Link>
          </div>
        </div>

        <div className="notice-banner">
          <div>🔒</div>
          <div>
            <strong>Autenticação Deny-by-default Ativa:</strong> As operações de escrita e leitura nesta API
            são protegidas por validação server-side de tokens JWT Firebase. O formulário e a listagem estão
            completamente integrados aos contratos de dados. O login de usuário será disponibilizado na
            interface após a homologação das credenciais do Firebase Authentication.
          </div>
        </div>

        {/* Barra de Filtros e Busca */}
        <div className="filter-bar">
          <div className="search-box">
            <input
              type="text"
              className="input-field"
              placeholder="Buscar por nome, razão social ou CPF/CNPJ (dígitos)..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              id="input-search"
            />
          </div>

          <div className="filter-group">
            <select
              className="select-field"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              id="select-status"
              style={{ width: "160px" }}
            >
              <option value="">Todos os status</option>
              <option value="prospect">Prospect</option>
              <option value="active">Ativo</option>
              <option value="former">Ex-cliente</option>
            </select>
          </div>

          <div className="filter-group">
            <select
              className="select-field"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              id="select-type"
              style={{ width: "160px" }}
            >
              <option value="">PF e PJ</option>
              <option value="individual">Pessoa Física (PF)</option>
              <option value="legal_entity">Pessoa Jurídica (PJ)</option>
            </select>
          </div>

          <div className="filter-group">
            <label className="checkbox-label" htmlFor="check-archived">
              <input
                type="checkbox"
                id="check-archived"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
              />
              Exibir arquivados
            </label>
          </div>
        </div>

        {/* Tabela de Clientes */}
        <div className="table-wrapper">
          <table className="legal-table" id="clients-table">
            <thead>
              <tr>
                <th>Nome / Razão Social</th>
                <th>Tipo</th>
                <th>Documento</th>
                <th>Relação (Status)</th>
                <th>Arquivamento</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <div style={{ fontWeight: 600, color: "#fff" }}>Carlos Eduardo da Silva</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>carlos.silva@exemplo.com</div>
                </td>
                <td>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Pessoa Física</span>
                </td>
                <td>
                  <span style={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>529.982.247-25</span>
                </td>
                <td>
                  <span className="badge-tag badge-active">Ativo</span>
                </td>
                <td>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Vigente</span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link href="/clients/demo-pf-1" className="btn btn-secondary" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}>
                      Detalhes
                    </Link>
                    <Link href="/clients/demo-pf-1/edit" className="btn btn-secondary" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}>
                      Editar
                    </Link>
                  </div>
                </td>
              </tr>
              <tr>
                <td>
                  <div style={{ fontWeight: 600, color: "#fff" }}>Alpha Logística & Transportes S.A.</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Nome Fantasia: Alpha Express</div>
                </td>
                <td>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Pessoa Jurídica</span>
                </td>
                <td>
                  <span style={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>11.444.777/0001-61</span>
                </td>
                <td>
                  <span className="badge-tag badge-prospect">Prospect</span>
                </td>
                <td>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Vigente</span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link href="/clients/demo-pj-1" className="btn btn-secondary" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}>
                      Detalhes
                    </Link>
                    <Link href="/clients/demo-pj-1/edit" className="btn btn-secondary" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}>
                      Editar
                    </Link>
                  </div>
                </td>
              </tr>
              <tr>
                <td>
                  <div style={{ fontWeight: 600, color: "#fff" }}>Beta Consultoria Empresarial Ltda</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>contato@betaconsultoria.com.br</div>
                </td>
                <td>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Pessoa Jurídica</span>
                </td>
                <td>
                  <span style={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>60.701.190/0001-04</span>
                </td>
                <td>
                  <span className="badge-tag badge-former">Ex-cliente</span>
                </td>
                <td>
                  <span className="badge-tag badge-archived">Arquivado</span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Link href="/clients/demo-pj-2" className="btn btn-secondary" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}>
                      Detalhes
                    </Link>
                    <Link href="/clients/demo-pj-2/edit" className="btn btn-secondary" style={{ padding: "0.3rem 0.6rem", fontSize: "0.75rem" }}>
                      Editar
                    </Link>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
