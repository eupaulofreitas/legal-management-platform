"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import type {
  ConflictCheck,
  ConflictCheckStatus,
  ConflictSignalStrength,
  ConflictConclusion,
} from "@/domain/entities/conflict-check";

export default function ConflictCheckDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [check, setCheck] = useState<ConflictCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Formulário de Revisão Humana
  const [reviewConclusion, setReviewConclusion] =
    useState<ConflictConclusion>("cleared");
  const [reviewNotes, setReviewNotes] = useState("");

  const loadCheck = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/conflict-checks/${id}`, {
        headers: {
          Authorization: "Bearer dev-token",
        },
      });

      const json = await res.json();
      if (json.status === "ok" && json.data) {
        setCheck(json.data);
      } else {
        setError(json.error?.message || "Falha ao carregar verificação.");
      }
    } catch {
      setError("Erro de comunicação ao carregar a verificação.");
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetch(`/api/conflict-checks/${id}`, {
      headers: {
        Authorization: "Bearer dev-token",
      },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!ignore) {
          if (json.status === "ok" && json.data) {
            setCheck(json.data);
          } else {
            setError(json.error?.message || "Falha ao carregar verificação.");
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("Erro de comunicação ao carregar a verificação.");
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [id]);

  const handleRunSearch = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/conflict-checks/${id}/run`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
        },
      });

      const json = await res.json();
      if (json.status === "ok") {
        await loadCheck();
      } else {
        setError(json.error?.message || "Falha ao executar verificação.");
      }
    } catch {
      setError("Erro de comunicação ao executar verificação.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReviewSubmit = async (runNumber: number) => {
    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/conflict-checks/${id}/review`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          runNumber,
          conclusion: reviewConclusion,
          notes: reviewNotes.trim(),
        }),
      });

      const json = await res.json();
      if (json.status === "ok") {
        setReviewNotes("");
        await loadCheck();
      } else {
        setError(json.error?.message || "Falha ao registrar parecer.");
      }
    } catch {
      setError("Erro de comunicação ao registrar parecer.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelCheck = async () => {
    const reason = window.prompt(
      "Informe o motivo do cancelamento desta verificação:"
    );
    if (!reason || reason.trim().length < 3) {
      if (reason !== null) {
        alert("O motivo do cancelamento deve ter pelo menos 3 caracteres.");
      }
      return;
    }

    setActionLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/conflict-checks/${id}/cancel`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason: reason.trim() }),
      });

      const json = await res.json();
      if (json.status === "ok") {
        await loadCheck();
      } else {
        setError(json.error?.message || "Falha ao cancelar verificação.");
      }
    } catch {
      setError("Erro de comunicação ao cancelar verificação.");
    } finally {
      setActionLoading(false);
    }
  };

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

  const getSignalBadge = (strength: ConflictSignalStrength) => {
    switch (strength) {
      case "strong":
        return <span className="badge badge-strong">Sinal Forte</span>;
      case "medium":
        return <span className="badge badge-medium">Sinal Médio</span>;
      case "weak":
        return <span className="badge badge-weak">Sinal Fraco</span>;
    }
  };

  const formatConclusionLabel = (conclusion: ConflictConclusion) => {
    switch (conclusion) {
      case "cleared":
        return "Liberado";
      case "conflict_confirmed":
        return "Conflito Confirmado";
      case "cleared_with_reservations":
        return "Liberado com Ressalvas";
    }
  };

  if (loading) {
    return (
      <div className="page-wrapper">
        <AppHeader />
        <main className="main-container" style={{ maxWidth: 960, textAlign: "center", padding: "4rem 0" }}>
          <p style={{ color: "var(--text-secondary)" }}>Carregando dados da verificação...</p>
        </main>
      </div>
    );
  }

  if (!check) {
    return (
      <div className="page-wrapper">
        <AppHeader />
        <main className="main-container" style={{ maxWidth: 960, textAlign: "center", padding: "4rem 0" }}>
          <h2 style={{ color: "#f87171" }}>Verificação não encontrada</h2>
          <Link href="/conflict-checks" style={{ color: "var(--accent-indigo)", marginTop: "1rem", display: "inline-block" }}>
            ← Voltar para listagem
          </Link>
        </main>
      </div>
    );
  }

  // Ordena os runs do mais recente para o mais antigo para visualização
  const sortedRuns = [...(check.runs || [])].sort((a, b) => b.runNumber - a.runNumber);
  const latestRun = sortedRuns[0];

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 1040 }}>
        {/* Cabeçalho do Detalhe */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "2rem" }}>
          <div>
            <Link href="/conflict-checks" style={{ color: "var(--accent-indigo)", textDecoration: "none", fontSize: "0.875rem" }}>
              ← Voltar para listagem
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginTop: "0.5rem" }}>
              <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#fff" }}>
                Verificação de Conflito
              </h1>
              {getStatusBadge(check.status)}
            </div>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9375rem", marginTop: "0.25rem" }}>
              ID: {check.id} • Versão: {check.version} • Solicitado em: {new Date(check.createdAt).toLocaleString("pt-BR")}
            </p>
          </div>

          {/* Barra de Ações */}
          <div style={{ display: "flex", gap: "0.75rem" }}>
            {check.status !== "cancelled" && (
              <>
                <button
                  type="button"
                  disabled={actionLoading || check.status === "executing"}
                  onClick={handleRunSearch}
                  style={{
                    padding: "0.625rem 1.25rem",
                    background: "var(--accent-indigo)",
                    border: "none",
                    borderRadius: "8px",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: actionLoading || check.status === "executing" ? "not-allowed" : "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  {actionLoading ? "Processando..." : (sortedRuns.length === 0 ? "Executar Verificação" : "Reexecutar Verificação")}
                </button>

                {check.status !== "executing" && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={handleCancelCheck}
                    style={{
                      padding: "0.625rem 1rem",
                      background: "rgba(239, 68, 68, 0.15)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      borderRadius: "8px",
                      color: "#f87171",
                      cursor: actionLoading ? "not-allowed" : "pointer",
                      fontSize: "0.875rem",
                    }}
                  >
                    Cancelar
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {error && (
          <div style={{ padding: "1rem", background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", color: "#f87171", marginBottom: "1.5rem" }}>
            {error}
          </div>
        )}

        {/* 1. Contexto e Partes */}
        <div className="form-card" style={{ marginBottom: "1.5rem" }}>
          <div className="form-section-title">
            <span>Objeto da Consulta / Demanda</span>
          </div>
          <p style={{ color: "var(--text-primary)", fontSize: "1rem", lineHeight: 1.6 }}>
            {check.matterDescription}
          </p>
        </div>

        <div className="form-card" style={{ marginBottom: "1.5rem" }}>
          <div className="form-section-title">
            <span>Partes Envolvidas Pesquisadas ({check.subjects?.length ?? 0})</span>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
              <thead>
                <tr style={{ color: "var(--text-secondary)", borderBottom: "1px solid var(--border-subtle)" }}>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Papel</th>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Tipo</th>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Nome</th>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Documento</th>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>E-mail</th>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "left" }}>Telefone</th>
                </tr>
              </thead>
              <tbody>
                {check.subjects?.map((s) => (
                  <tr key={s.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--accent-indigo)" }}>
                      {s.role === "prospective_client" && "Cliente Candidato"}
                      {s.role === "opposing_party" && "Parte Adversa"}
                      {s.role === "related_party" && "Parte Relacionada"}
                      {s.role === "other" && "Outro"}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--text-secondary)" }}>
                      {s.personType === "individual" ? "Pessoa Física" : "Pessoa Jurídica"}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", fontWeight: 600, color: "#fff" }}>
                      {s.name}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--text-secondary)" }}>
                      {s.document ? `${s.documentType?.toUpperCase()}: ${s.document}` : "—"}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--text-secondary)" }}>
                      {s.email || "—"}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--text-secondary)" }}>
                      {s.phone || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 2. Evidências Fáticas Encontradas (Matches da Corrida Mais Recente) */}
        {latestRun && (
          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <div className="form-section-title">
              <span>Evidências Fáticas Identificadas (Corrida #{latestRun.runNumber})</span>
              <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                {latestRun.matchCount} correspondência(s) encontrada(s) em {latestRun.executionDurationMs ?? 0}ms
              </span>
            </div>

            {latestRun.matches && latestRun.matches.length > 0 ? (
              <div>
                {latestRun.matches.map((m) => (
                  <div key={m.id} className={`match-card ${m.signalStrength}`}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem" }}>
                      <div>
                        <span style={{ fontSize: "1rem", fontWeight: 700, color: "#fff" }}>
                          {m.entitySnapshot?.displayName}
                        </span>
                        <span style={{ marginLeft: "0.75rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                          ({m.entitySnapshot?.personType === "individual" ? "Pessoa Física" : "Pessoa Jurídica"} • Status Cadastral: {m.entitySnapshot?.clientStatus})
                        </span>
                      </div>
                      {getSignalBadge(m.signalStrength)}
                    </div>

                    <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)", lineHeight: 1.6 }}>
                      <p>
                        <strong>Regra de Correspondência:</strong> <code>{m.matchType}</code> (Campo: <code>{m.matchedField}</code>)
                      </p>
                      {m.entitySnapshot?.documentMasked && (
                        <p>
                          <strong>Documento no Cadastro (Mascarado):</strong> {m.entitySnapshot.documentMasked}
                        </p>
                      )}
                      {m.entitySnapshot?.contactMasked && (
                        <p>
                          <strong>Contato no Cadastro (Mascarado):</strong> {m.entitySnapshot.contactMasked}
                        </p>
                      )}
                      {m.entitySnapshot?.isArchived && (
                        <p style={{ color: "#f87171" }}>
                          ⚠️ Este registro cadastral encontra-se arquivado operacionalmente no acervo do escritório.
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="notice-banner">
                <span>Nenhuma correspondência cadastral fática foi localizada nos registros do escritório nesta execução.</span>
              </div>
            )}

            {/* Formulário de Parecer Humano para esta corrida (se pendente) */}
            {latestRun.status === "completed" && !latestRun.conclusion && check.status === "pending_review" && (
              <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px solid var(--border-subtle)" }}>
                <h3 style={{ fontSize: "1.125rem", fontWeight: 600, color: "#fff", marginBottom: "1rem" }}>
                  Emissão de Parecer Profissional (Corrida #{latestRun.runNumber})
                </h3>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label className="form-label">Conclusão Profissional *</label>
                  <select
                    value={reviewConclusion}
                    onChange={(e) => setReviewConclusion(e.target.value as ConflictConclusion)}
                    style={{
                      width: "100%",
                      maxWidth: 480,
                      padding: "0.625rem",
                      background: "var(--bg-secondary)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  >
                    <option value="cleared">Liberado</option>
                    <option value="conflict_confirmed">Conflito Confirmado</option>
                    <option value="cleared_with_reservations">Liberado com Ressalvas</option>
                  </select>
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label className="form-label">Fundamentação e Notas do Parecer * (Mínimo 5 caracteres)</label>
                  <textarea
                    rows={4}
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Descreva a fundamentação fática da decisão (ex.: homônimo verificado por documento distinto; ou cliente ativo da carteira cível colidente com a parte adversária)."
                    style={{
                      width: "100%",
                      padding: "0.75rem",
                      background: "rgba(0,0,0,0.25)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "8px",
                      color: "#fff",
                      fontSize: "0.875rem",
                    }}
                  />
                </div>

                <button
                  type="button"
                  disabled={actionLoading || reviewNotes.trim().length < 5}
                  onClick={() => handleReviewSubmit(latestRun.runNumber)}
                  style={{
                    padding: "0.75rem 1.5rem",
                    background: "var(--accent-indigo)",
                    border: "none",
                    borderRadius: "8px",
                    color: "#fff",
                    fontWeight: 600,
                    cursor: actionLoading || reviewNotes.trim().length < 5 ? "not-allowed" : "pointer",
                  }}
                >
                  {actionLoading ? "Gravando..." : "Registrar Conclusão Humana"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3. Histórico Inviolável de Todas as Execuções e Pareceres */}
        <div className="form-card">
          <div className="form-section-title">
            <span>Histórico Cronológico de Execuções e Pareceres ({check.runs?.length ?? 0})</span>
          </div>

          {sortedRuns.length === 0 ? (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              Nenhuma busca foi executada para este rascunho ainda.
            </p>
          ) : (
            <div>
              {sortedRuns.map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: "1rem",
                    background: "rgba(0,0,0,0.2)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "8px",
                    marginBottom: "1rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                    <span style={{ fontWeight: 600, color: "#fff", fontSize: "0.9375rem" }}>
                      Corrida #{r.runNumber} • Status Técnico: <code>{r.status}</code>
                    </span>
                    <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                      {new Date(r.startedAt).toLocaleString("pt-BR")}
                    </span>
                  </div>

                  <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                    Matches: {r.matchCount} • Executado por: <code>{r.executedBy}</code> • Duração: {r.executionDurationMs ?? 0}ms
                  </div>

                  {r.conclusion ? (
                    <div style={{ marginTop: "0.75rem", padding: "0.75rem", background: "rgba(255,255,255,0.03)", borderRadius: "6px", borderLeft: "3px solid var(--accent-indigo)" }}>
                      <p style={{ fontWeight: 600, color: "#fff", fontSize: "0.875rem" }}>
                        Conclusão Registrada: <span style={{ color: "var(--accent-indigo)" }}>{formatConclusionLabel(r.conclusion)}</span>
                      </p>
                      <p style={{ color: "var(--text-primary)", fontSize: "0.875rem", marginTop: "0.25rem" }}>
                        {r.conclusionNotes}
                      </p>
                      <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                        Revisado por: <code>{r.reviewedBy}</code> em {r.reviewedAt ? new Date(r.reviewedAt).toLocaleString("pt-BR") : "—"}
                      </p>
                    </div>
                  ) : (
                    <div style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--text-muted)" }}>
                      Aguardando parecer profissional do revisor.
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
