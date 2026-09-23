"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import type { LegalCase, CaseType, CaseStatus } from "@/domain/entities/legal-case";
import { formatCnjProcessNumber } from "@/domain/validation/document-validators";

export default function CasesPage() {
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", "15");
    if (typeFilter) params.set("type", typeFilter);
    if (statusFilter) params.set("status", statusFilter);
    if (search.trim()) params.set("search", search.trim());

    fetch(`/api/cases?${params.toString()}`, {
      headers: {
        Authorization: "Bearer dev-token",
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!ignore) {
          if (json.status === "ok" && json.data) {
            setCases(json.data.items || []);
            setTotal(json.data.total || 0);
          } else {
            setError(json.error?.message || "Falha ao carregar processos.");
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("Erro de rede ao carregar lista de processos.");
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [page, typeFilter, statusFilter, search]);

  const getTypeBadge = (type: CaseType) => {
    switch (type) {
      case "judicial":
        return <span className="badge badge-judicial">Judicial</span>;
      case "administrative":
        return <span className="badge badge-administrative">Administrativo</span>;
      case "extrajudicial":
        return <span className="badge badge-extrajudicial">Extrajudicial</span>;
      default:
        return <span className="badge">{type}</span>;
    }
  };

  const getStatusBadge = (status: CaseStatus, archivedAt?: Date | null) => {
    if (archivedAt) {
      return <span className="badge badge-archived">Arquivado</span>;
    }
    switch (status) {
      case "intake":
        return <span className="badge badge-intake">Em Triagem</span>;
      case "active":
        return <span className="badge badge-active">Ativo</span>;
      case "suspended":
        return <span className="badge badge-suspended">Suspenso</span>;
      case "closed":
        return <span className="badge badge-closed">Encerrado</span>;
      default:
        return <span className="badge">{status}</span>;
    }
  };

  const getPrimaryClient = (legalCase: LegalCase) => {
    const primary = legalCase.clients?.find((c) => c.isPrimary);
    return primary?.clientName || "Sem cliente vinculado";
  };

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 1180 }}>
        {/* Cabeçalho da Listagem */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
          <div>
            <h1 style={{ fontSize: "2rem", fontWeight: 700, color: "#fff", marginBottom: "0.5rem" }}>
              Processos e Casos
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9375rem" }}>
              Gestão integrada de demandas judiciais, processos administrativos e consultoria extrajudicial.
            </p>
          </div>

          <Link href="/cases/new" className="btn btn-primary" style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span>+</span> Novo Caso / Processo
          </Link>
        </div>

        {/* Barra de Filtros e Busca */}
        <div
          className="form-card"
          style={{
            marginBottom: "1.5rem",
            padding: "1.25rem",
            display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr auto",
            gap: "1rem",
            alignItems: "center",
          }}
        >
          <div>
            <input
              type="text"
              placeholder="Buscar por número, título, tribunal ou parte..."
              className="form-input"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <select
              className="form-input"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todos os Tipos</option>
              <option value="judicial">Judicial</option>
              <option value="administrative">Administrativo</option>
              <option value="extrajudicial">Extrajudicial</option>
            </select>
          </div>

          <div>
            <select
              className="form-input"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todos os Status</option>
              <option value="intake">Em Triagem</option>
              <option value="active">Ativo</option>
              <option value="suspended">Suspenso</option>
              <option value="closed">Encerrado</option>
            </select>
          </div>

          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch("");
                setTypeFilter("");
                setStatusFilter("");
                setPage(1);
              }}
              style={{ fontSize: "0.875rem" }}
            >
              Limpar
            </button>
          </div>
        </div>

        {/* Feedback de Erro */}
        {error && (
          <div className="badge badge-conflict" style={{ marginBottom: "1.5rem", padding: "1rem", borderRadius: "8px" }}>
            {error}
          </div>
        )}

        {/* Lista / Tabela */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "3rem", color: "var(--text-secondary)" }}>
            Carregando casos e processos...
          </div>
        ) : cases.length === 0 ? (
          <div
            className="form-card"
            style={{
              padding: "3rem",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>📂</div>
            <h3 style={{ color: "#fff", marginBottom: "0.5rem" }}>Nenhum processo ou caso encontrado</h3>
            <p style={{ color: "var(--text-secondary)", marginBottom: "1.5rem", fontSize: "0.875rem" }}>
              Nenhum processo corresponde aos filtros selecionados.
            </p>
            <Link href="/cases/new" className="btn btn-primary">
              Cadastrar Primeiro Processo
            </Link>
          </div>
        ) : (
          /* Grid de Casos */
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {cases.map((c) => {
              const displayNum =
                c.numberingSystem === "cnj" && c.processNumber
                  ? formatCnjProcessNumber(c.processNumber)
                  : c.processNumber;

              return (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <div
                    className="match-card"
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "1.25rem 1.5rem",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                        {getTypeBadge(c.caseType)}
                        {getStatusBadge(c.status, c.archivedAt)}
                        {c.courtSecrecy && (
                          <span className="badge badge-restricted">🔒 Segredo de Justiça</span>
                        )}
                        {c.accessClassification === "restricted" && (
                          <span
                            className="badge"
                            style={{
                              background: "rgba(245, 158, 11, 0.15)",
                              color: "#f59e0b",
                              border: "1px solid rgba(245, 158, 11, 0.3)",
                            }}
                          >
                            Classificação interna: Restrito
                          </span>
                        )}
                        <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                          Área: <strong style={{ color: "#e2e8f0" }}>{c.legalArea}</strong>
                        </span>
                      </div>

                      <h3 style={{ fontSize: "1.125rem", fontWeight: 600, color: "#fff", marginBottom: "0.375rem" }}>
                        {c.title}
                      </h3>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                        <span>
                          Cliente: <strong style={{ color: "#cbd5e1" }}>{getPrimaryClient(c)}</strong>
                        </span>
                        {displayNum && (
                          <span>
                            Nº: <strong style={{ color: "#93c5fd" }}>{displayNum}</strong>
                          </span>
                        )}
                        {c.authorityName && (
                          <span>
                            Órgão/Tribunal: <strong style={{ color: "#cbd5e1" }}>{c.authorityName}</strong>
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ textAlign: "right", marginLeft: "1.5rem" }}>
                      <span style={{ fontSize: "0.875rem", color: "#60a5fa", fontWeight: 500 }}>
                        Ver Detalhes →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}

            {/* Paginação */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1rem" }}>
              <span style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                Total: <strong>{total}</strong> caso(s)
              </span>

              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={{ fontSize: "0.8125rem" }}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={page * 15 >= total}
                  onClick={() => setPage((p) => p + 1)}
                  style={{ fontSize: "0.8125rem" }}
                >
                  Próxima
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
