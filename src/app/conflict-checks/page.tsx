"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import type { ConflictCheck, ConflictCheckStatus } from "@/domain/entities/conflict-check";

export default function ConflictChecksPage() {
  const [checks, setChecks] = useState<ConflictCheck[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const query = statusFilter ? `?status=${statusFilter}` : "";

    fetch(`/api/conflict-checks${query}`, {
      headers: {
        Authorization: "Bearer dev-token",
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!ignore) {
          if (json.status === "ok" && json.data) {
            setChecks(json.data.items || []);
          } else if (json.status === 401) {
            setChecks([]);
          } else {
            setError(json.error?.message || "Falha ao carregar verificações.");
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("Erro de comunicação ao carregar verificações.");
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [statusFilter]);

  const getStatusBadge = (status: ConflictCheckStatus) => {
    switch (status) {
      case "draft":
        return <span className="badge badge-draft">Rascunho</span>;
      case "executing":
        return <span className="badge badge-executing">Executando...</span>;
      case "pending_review":
        return <span className="badge badge-pending">Revisão Pendente</span>;
      case "reviewed":
        return <span className="badge badge-cleared">Revisado</span>;
      case "cancelled":
        return <span className="badge badge-cancelled">Cancelado</span>;
      default:
        return <span className="badge">{status}</span>;
    }
  };

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 1080 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#fff", marginBottom: "0.5rem" }}>
              Verificação Preventiva de Conflito de Interesses
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9375rem" }}>
              Confronto determinístico cadastral com rastreabilidade e histórico inviolável de revisões.
            </p>
          </div>

          <Link href="/conflict-checks/new" className="btn btn-primary" style={{ padding: "0.75rem 1.25rem", textDecoration: "none" }}>
            + Nova Verificação
          </Link>
        </div>

        {/* Barra de Filtros */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem" }}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              padding: "0.625rem 1rem",
              background: "var(--bg-secondary)",
              border: "1px solid var(--border-subtle)",
              borderRadius: "8px",
              color: "var(--text-primary)",
              fontSize: "0.875rem",
            }}
          >
            <option value="">Todos os Status</option>
            <option value="draft">Rascunho</option>
            <option value="executing">Executando</option>
            <option value="pending_review">Revisão Pendente</option>
            <option value="reviewed">Revisado</option>
            <option value="cancelled">Cancelado</option>
          </select>
        </div>

        {error && (
          <div style={{ padding: "1rem", background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", color: "#f87171", marginBottom: "1.5rem" }}>
            {error}
          </div>
        )}

        {/* Tabela de Verificações */}
        <div style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)", borderRadius: "12px", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-subtle)", background: "rgba(255,255,255,0.02)", color: "var(--text-secondary)" }}>
                <th style={{ padding: "1rem" }}>Data</th>
                <th style={{ padding: "1rem" }}>Assunto / Demanda</th>
                <th style={{ padding: "1rem" }}>Partes</th>
                <th style={{ padding: "1rem" }}>Corridas</th>
                <th style={{ padding: "1rem" }}>Status</th>
                <th style={{ padding: "1rem", textAlign: "right" }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ padding: "3rem", textAlign: "center", color: "var(--text-secondary)" }}>
                    Carregando verificações...
                  </td>
                </tr>
              ) : checks.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: "3rem", textAlign: "center", color: "var(--text-secondary)" }}>
                    Nenhuma verificação de conflito cadastrada até o momento.
                  </td>
                </tr>
              ) : (
                checks.map((c) => (
                  <tr key={c.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                    <td style={{ padding: "1rem", color: "var(--text-muted)" }}>
                      {new Date(c.createdAt).toLocaleDateString("pt-BR")}
                    </td>
                    <td style={{ padding: "1rem", fontWeight: 500, color: "#fff" }}>
                      {c.matterDescription}
                    </td>
                    <td style={{ padding: "1rem", color: "var(--text-secondary)" }}>
                      {c.subjects?.length ?? 0}
                    </td>
                    <td style={{ padding: "1rem", color: "var(--text-secondary)" }}>
                      {c.runs?.length ?? 0}
                    </td>
                    <td style={{ padding: "1rem" }}>
                      {getStatusBadge(c.status)}
                    </td>
                    <td style={{ padding: "1rem", textAlign: "right" }}>
                      <Link
                        href={`/conflict-checks/${c.id}`}
                        style={{
                          padding: "0.375rem 0.75rem",
                          background: "rgba(99, 102, 241, 0.15)",
                          border: "1px solid rgba(99, 102, 241, 0.3)",
                          borderRadius: "6px",
                          color: "#818cf8",
                          textDecoration: "none",
                          fontSize: "0.8125rem",
                        }}
                      >
                        Ver Detalhes
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
