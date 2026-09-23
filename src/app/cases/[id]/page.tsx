"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import type { LegalCase, CaseClient, CaseParty } from "@/domain/entities/legal-case";
import { formatCnjProcessNumber } from "@/domain/validation/document-validators";

export default function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [legalCase, setLegalCase] = useState<LegalCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Clientes disponíveis para seleção
  const [clientsList, setClientsList] = useState<Array<{ id: string; name: string | null; companyName: string | null }>>([]);

  // Modais de Clientes
  const [addClientModalOpen, setAddClientModalOpen] = useState(false);
  const [newClientId, setNewClientId] = useState("");
  const [newClientRole, setNewClientRole] = useState("represented");
  const [newClientIsPrimary, setNewClientIsPrimary] = useState(false);
  const [newClientNotes, setNewClientNotes] = useState("");

  const [editClientModalOpen, setEditClientModalOpen] = useState(false);
  const [editingClientRel, setEditingClientRel] = useState<CaseClient | null>(null);
  const [editClientRole, setEditClientRole] = useState("");
  const [editClientNotes, setEditClientNotes] = useState("");

  // Modais de Partes
  const [addPartyModalOpen, setAddPartyModalOpen] = useState(false);
  const [partyIsLinked, setPartyIsLinked] = useState(false);
  const [partyClientId, setPartyClientId] = useState("");
  const [partySide, setPartySide] = useState<"represented" | "opposing" | "third_party">("opposing");
  const [partyRole, setPartyRole] = useState("reu");
  const [partyPersonType, setPartyPersonType] = useState<"individual" | "legal_entity">("individual");
  const [partyDisplayName, setPartyDisplayName] = useState("");
  const [partyDocType, setPartyDocType] = useState<"cpf" | "cnpj" | "">("cpf");
  const [partyDocument, setPartyDocument] = useState("");
  const [partyNotes, setPartyNotes] = useState("");

  const [editPartyModalOpen, setEditPartyModalOpen] = useState(false);
  const [editingParty, setEditingParty] = useState<CaseParty | null>(null);
  const [editPartySide, setEditPartySide] = useState<"represented" | "opposing" | "third_party">("opposing");
  const [editPartyRole, setEditPartyRole] = useState("");
  const [editPartyNotes, setEditPartyNotes] = useState("");

  useEffect(() => {
    let ignore = false;
    fetch(`/api/cases/${id}`, {
      headers: { Authorization: "Bearer dev-token" },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!ignore) {
          if (json.status === "ok" && json.data) {
            setLegalCase(json.data);
          } else {
            setError(json.error?.message || "Processo não encontrado.");
          }
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("Erro de rede ao carregar detalhes do processo.");
          setLoading(false);
        }
      });

    // Carrega clientes para seleção em modais
    fetch("/api/clients?limit=100&archived=all", {
      headers: { Authorization: "Bearer dev-token" },
    })
      .then((res) => res.json())
      .then((json) => {
        if (!ignore && json.status === "ok" && json.data?.items) {
          setClientsList(json.data.items);
          if (json.data.items[0]) {
            setNewClientId(json.data.items[0].id);
            setPartyClientId(json.data.items[0].id);
          }
        }
      })
      .catch(() => {});

    return () => {
      ignore = true;
    };
  }, [id]);

  const reloadCase = async () => {
    const res = await fetch(`/api/cases/${id}`, {
      headers: { Authorization: "Bearer dev-token" },
    });
    const json = await res.json();
    if (json.status === "ok" && json.data) {
      setLegalCase(json.data);
    }
  };

  const handleArchive = async () => {
    if (!archiveReason.trim()) return;
    setActionLoading(true);

    try {
      const res = await fetch(`/api/cases/${id}/archive`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: archiveReason.trim(),
          version: legalCase?.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        setArchiveModalOpen(false);
        setArchiveReason("");
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao arquivar processo.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestore = async () => {
    if (!confirm("Deseja realmente restaurar este processo para a listagem ativa?")) return;
    setActionLoading(true);

    try {
      const res = await fetch(`/api/cases/${id}/restore`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          version: legalCase?.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao restaurar processo.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handlePromotePrimaryClient = async (relationId: string) => {
    if (!legalCase) return;
    if (!confirm("Deseja definir este cliente como o principal da demanda?")) return;
    setActionLoading(true);

    try {
      const res = await fetch(`/api/cases/${id}/clients/${relationId}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isPrimary: true,
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao promover cliente principal.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveClient = async (relation: CaseClient) => {
    if (!legalCase) return;
    const reason = prompt(`Informe a justificativa para desvincular o cliente ${relation.clientName || ""}:`);
    if (!reason || !reason.trim()) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/clients/${relation.id}/remove`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: reason.trim(),
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao desvincular cliente.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestoreClient = async (relationId: string) => {
    if (!legalCase) return;
    if (!confirm("Deseja restaurar o vínculo deste cliente no processo?")) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/clients/${relationId}/restore`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao restaurar vínculo do cliente.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!legalCase || !newClientId) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/clients`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId: newClientId,
          role: newClientRole.trim() || "represented",
          isPrimary: newClientIsPrimary,
          notes: newClientNotes.trim() || null,
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        setAddClientModalOpen(false);
        setNewClientNotes("");
        setNewClientIsPrimary(false);
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao vincular cliente.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditClientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!legalCase || !editingClientRel) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/clients/${editingClientRel.id}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: editClientRole.trim(),
          notes: editClientNotes.trim() || null,
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        setEditClientModalOpen(false);
        setEditingClientRel(null);
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao atualizar vínculo do cliente.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveParty = async (party: CaseParty) => {
    if (!legalCase) return;
    const reason = prompt(`Informe a justificativa para desvincular a parte ${party.displayName}:`);
    if (!reason || !reason.trim()) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/parties/${party.id}/remove`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: reason.trim(),
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao desvincular parte.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestoreParty = async (partyId: string) => {
    if (!legalCase) return;
    if (!confirm("Deseja restaurar esta parte na composição do processo?")) return;

    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/parties/${partyId}/restore`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao restaurar parte.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddPartySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!legalCase) return;
    setActionLoading(true);
    try {
      const payload: Record<string, unknown> = {
        side: partySide,
        proceduralRole: partyRole.trim(),
        expectedVersion: legalCase.version,
        notes: partyNotes.trim() || null,
      };

      if (partyIsLinked) {
        payload["clientId"] = partyClientId;
        if (partyDisplayName.trim()) payload["displayName"] = partyDisplayName.trim();
      } else {
        payload["personType"] = partyPersonType;
        payload["displayName"] = partyDisplayName.trim();
        if (partyDocument.trim()) {
          payload["documentType"] = partyDocType || undefined;
          payload["document"] = partyDocument.trim();
        }
      }

      const res = await fetch(`/api/cases/${id}/parties`, {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        setAddPartyModalOpen(false);
        setPartyDisplayName("");
        setPartyDocument("");
        setPartyNotes("");
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao adicionar parte.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditPartySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!legalCase || !editingParty) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/cases/${id}/parties/${editingParty.id}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          side: editPartySide,
          proceduralRole: editPartyRole.trim(),
          notes: editPartyNotes.trim() || null,
          expectedVersion: legalCase.version,
        }),
      });
      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        alert("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
        reloadCase();
        return;
      }
      if (json.status === "ok") {
        setEditPartyModalOpen(false);
        setEditingParty(null);
        reloadCase();
      } else {
        alert(json.error?.message || "Erro ao atualizar parte.");
      }
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-wrapper">
        <AppHeader />
        <main className="main-container" style={{ maxWidth: 1080, textAlign: "center", padding: "4rem 0" }}>
          <p style={{ color: "var(--text-secondary)" }}>Carregando dados do processo...</p>
        </main>
      </div>
    );
  }

  if (error || !legalCase) {
    return (
      <div className="page-wrapper">
        <AppHeader />
        <main className="main-container" style={{ maxWidth: 1080 }}>
          <div className="badge badge-conflict" style={{ padding: "1.5rem", borderRadius: "10px", textAlign: "center" }}>
            <h2>{error || "Processo não encontrado"}</h2>
            <Link href="/cases" className="btn btn-secondary" style={{ marginTop: "1rem", display: "inline-block" }}>
              ← Voltar para listagem
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const representedParties = legalCase.parties?.filter((p) => p.side === "represented") || [];
  const opposingParties = legalCase.parties?.filter((p) => p.side === "opposing") || [];
  const thirdParties = legalCase.parties?.filter((p) => p.side === "third_party") || [];

  const formattedValue = legalCase.caseValue
    ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: legalCase.currency || "BRL" }).format(
        Number(legalCase.caseValue)
      )
    : "Não informado";

  const displayProcessNumber =
    legalCase.numberingSystem === "cnj" && legalCase.processNumber
      ? formatCnjProcessNumber(legalCase.processNumber)
      : legalCase.processNumber;

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 1080 }}>
        {/* Breadcrumb e Ações Superiores */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
          <div>
            <Link href="/cases" style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "0.875rem" }}>
              ← Voltar para listagem de processos
            </Link>
            <h1 style={{ fontSize: "1.875rem", fontWeight: 700, color: "#fff", marginTop: "0.5rem", marginBottom: "0.5rem" }}>
              {legalCase.title}
            </h1>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.625rem", alignItems: "center" }}>
              <span className={`badge badge-${legalCase.caseType}`}>{legalCase.caseType.toUpperCase()}</span>
              {legalCase.archivedAt ? (
                <span className="badge badge-archived">ARQUIVADO</span>
              ) : (
                <span className={`badge badge-${legalCase.status}`}>{legalCase.status.toUpperCase()}</span>
              )}
              {legalCase.phase && <span className="badge badge-draft">Fase: {legalCase.phase}</span>}
              <span className="badge" style={{ background: "rgba(255,255,255,0.06)", color: "#cbd5e1" }}>
                Área: {legalCase.legalArea}
              </span>
              {legalCase.courtSecrecy && (
                <span className="badge badge-restricted">🔒 Segredo de Justiça</span>
              )}
              {legalCase.accessClassification === "restricted" && (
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
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.75rem" }}>
            <Link href={`/cases/${legalCase.id}/edit`} className="btn btn-secondary" style={{ fontSize: "0.875rem" }}>
              ✏️ Editar
            </Link>
            {legalCase.archivedAt ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleRestore}
                disabled={actionLoading}
                style={{ fontSize: "0.875rem" }}
              >
                Desarquivar
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setArchiveModalOpen(true)}
                disabled={actionLoading}
                style={{ fontSize: "0.875rem", color: "#f87171" }}
              >
                Arquivar
              </button>
            )}
          </div>
        </div>

        {/* Banner de Arquivamento (se aplicável) */}
        {legalCase.archivedAt && (
          <div className="notice-banner" style={{ borderColor: "rgba(239, 68, 68, 0.4)", background: "rgba(239, 68, 68, 0.08)", color: "#fca5a5" }}>
            <div>
              <strong>Processo Arquivado Operacionalmente</strong>
              <div style={{ fontSize: "0.8125rem", marginTop: "0.25rem" }}>
                Motivo: {legalCase.archiveReason || "Não especificado."}
              </div>
            </div>
          </div>
        )}

        {/* Grid Principal */}
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1.5rem", marginBottom: "2rem" }}>
          {/* Coluna Esquerda: Dados Processuais e Partes */}
          <div>
            {/* Cartão de Dados Processuais */}
            <div className="form-card">
              <h2 className="form-section-title">Dados do Procedimento</h2>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
                <div>
                  <span className="form-label">Número do Processo</span>
                  <strong style={{ fontSize: "1rem", color: displayProcessNumber ? "#93c5fd" : "#94a3b8" }}>
                    {displayProcessNumber || "Não distribuído / Sem número"}
                  </strong>
                </div>

                <div>
                  <span className="form-label">Valor da Causa</span>
                  <strong style={{ fontSize: "1rem", color: "#e2e8f0" }}>
                    {formattedValue}
                  </strong>
                </div>
              </div>

              {legalCase.caseType === "judicial" && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "1rem" }}>
                  <div>
                    <span className="form-label">Tribunal</span>
                    <span style={{ color: "#fff" }}>{legalCase.authorityName || "—"}</span>
                  </div>
                  <div>
                    <span className="form-label">Vara / Órgão Julgador</span>
                    <span style={{ color: "#fff" }}>{legalCase.authorityUnit || "—"}</span>
                  </div>
                  <div>
                    <span className="form-label">Comarca / UF</span>
                    <span style={{ color: "#fff" }}>
                      {legalCase.district ? `${legalCase.district} / ${legalCase.state || "—"}` : legalCase.state || "—"}
                    </span>
                  </div>
                </div>
              )}

              {legalCase.caseType === "administrative" && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "1rem" }}>
                  <div>
                    <span className="form-label">Órgão Administrativo</span>
                    <span style={{ color: "#fff" }}>{legalCase.authorityName || "—"}</span>
                  </div>
                  <div>
                    <span className="form-label">Unidade</span>
                    <span style={{ color: "#fff" }}>{legalCase.authorityUnit || "—"}</span>
                  </div>
                  <div>
                    <span className="form-label">Esfera</span>
                    <span style={{ color: "#fff" }}>{legalCase.administrativeSphere?.toUpperCase() || "—"}</span>
                  </div>
                </div>
              )}

              {legalCase.summary && (
                <div style={{ marginTop: "1.25rem", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "1rem" }}>
                  <span className="form-label">Objeto / Resumo</span>
                  <p style={{ color: "#cbd5e1", fontSize: "0.875rem", lineHeight: 1.5, margin: 0 }}>
                    {legalCase.summary}
                  </p>
                </div>
              )}
            </div>

            {/* Cartão de Partes e Polos */}
            <div className="form-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 className="form-section-title" style={{ margin: 0 }}>Composição de Partes e Polos</h2>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAddPartyModalOpen(true)}
                  style={{ fontSize: "0.75rem", padding: "0.35rem 0.65rem" }}
                >
                  + Adicionar Parte
                </button>
              </div>

              {/* Polo Representado */}
              <div className="polo-section represented">
                <span className="polo-header">POLO REPRESENTADO / ASSISTIDO</span>
                {representedParties.length === 0 ? (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: "0.5rem 0" }}>
                    Nenhuma parte cadastrada neste polo.
                  </p>
                ) : (
                  representedParties.map((p) => (
                    <div key={p.id} className="party-row" style={{ opacity: p.removedAt ? 0.5 : 1 }}>
                      <div>
                        <strong>{p.displayName}</strong>
                        {p.document && <span style={{ marginLeft: "0.5rem", color: "#94a3b8", fontSize: "0.75rem" }}>({p.document})</span>}
                        {p.removedAt && (
                          <span style={{ marginLeft: "0.5rem", color: "#f87171", fontSize: "0.75rem" }}>
                            [Removido: {p.removalReason}]
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <span className="badge badge-draft">{p.proceduralRole}</span>
                        {!p.removedAt ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingParty(p);
                                setEditPartySide(p.side);
                                setEditPartyRole(p.proceduralRole);
                                setEditPartyNotes(p.notes || "");
                                setEditPartyModalOpen(true);
                              }}
                              style={{ background: "none", border: "none", color: "#93c5fd", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveParty(p)}
                              style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Desvincular
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRestoreParty(p.id)}
                            style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", fontSize: "0.75rem" }}
                          >
                            Restaurar
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Polo Oposto */}
              <div className="polo-section opposing" style={{ marginTop: "1rem" }}>
                <span className="polo-header">POLO OPOSTO / ADVERSO</span>
                {opposingParties.length === 0 ? (
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8125rem", margin: "0.5rem 0" }}>
                    Nenhuma parte adversa cadastrada.
                  </p>
                ) : (
                  opposingParties.map((p) => (
                    <div key={p.id} className="party-row" style={{ opacity: p.removedAt ? 0.5 : 1 }}>
                      <div>
                        <strong>{p.displayName}</strong>
                        {p.document && <span style={{ marginLeft: "0.5rem", color: "#94a3b8", fontSize: "0.75rem" }}>({p.document})</span>}
                        {p.removedAt && (
                          <span style={{ marginLeft: "0.5rem", color: "#f87171", fontSize: "0.75rem" }}>
                            [Removido: {p.removalReason}]
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <span className="badge badge-conflict">{p.proceduralRole}</span>
                        {!p.removedAt ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingParty(p);
                                setEditPartySide(p.side);
                                setEditPartyRole(p.proceduralRole);
                                setEditPartyNotes(p.notes || "");
                                setEditPartyModalOpen(true);
                              }}
                              style={{ background: "none", border: "none", color: "#93c5fd", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveParty(p)}
                              style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Desvincular
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRestoreParty(p.id)}
                            style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", fontSize: "0.75rem" }}
                          >
                            Restaurar
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Terceiros */}
              {thirdParties.length > 0 && (
                <div className="polo-section third-party" style={{ marginTop: "1rem" }}>
                  <span className="polo-header">TERCEIROS E INTERVENIENTES</span>
                  {thirdParties.map((p) => (
                    <div key={p.id} className="party-row" style={{ opacity: p.removedAt ? 0.5 : 1 }}>
                      <div>
                        <strong>{p.displayName}</strong>
                        {p.document && <span style={{ marginLeft: "0.5rem", color: "#94a3b8", fontSize: "0.75rem" }}>({p.document})</span>}
                        {p.removedAt && (
                          <span style={{ marginLeft: "0.5rem", color: "#f87171", fontSize: "0.75rem" }}>
                            [Removido: {p.removalReason}]
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                        <span className="badge badge-pending">{p.proceduralRole}</span>
                        {!p.removedAt ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingParty(p);
                                setEditPartySide(p.side);
                                setEditPartyRole(p.proceduralRole);
                                setEditPartyNotes(p.notes || "");
                                setEditPartyModalOpen(true);
                              }}
                              style={{ background: "none", border: "none", color: "#93c5fd", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveParty(p)}
                              style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Desvincular
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleRestoreParty(p.id)}
                            style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", fontSize: "0.75rem" }}
                          >
                            Restaurar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita: Clientes e Metadados */}
          <div>
            {/* Cartão de Clientes Vinculados */}
            <div className="form-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 className="form-section-title" style={{ margin: 0 }}>Clientes do Caso</h2>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAddClientModalOpen(true)}
                  style={{ fontSize: "0.75rem", padding: "0.35rem 0.65rem" }}
                >
                  + Vincular Cliente
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {legalCase.clients?.map((cl) => (
                  <div
                    key={cl.id}
                    style={{
                      background: cl.isPrimary ? "rgba(59, 130, 246, 0.08)" : "rgba(255, 255, 255, 0.02)",
                      border: cl.isPrimary ? "1px solid rgba(59, 130, 246, 0.3)" : "1px solid rgba(255, 255, 255, 0.06)",
                      borderRadius: "8px",
                      padding: "0.875rem",
                      opacity: cl.removedAt ? 0.5 : 1,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
                      <strong style={{ fontSize: "0.875rem", color: "#fff" }}>
                        {cl.clientName || "Cliente"}
                      </strong>
                      {cl.isPrimary && !cl.removedAt && (
                        <span className="badge badge-primary" style={{ fontSize: "0.6875rem" }}>PRINCIPAL</span>
                      )}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                      <span>Papel: {cl.role}</span>
                      {cl.clientDocument && <span>Doc: {cl.clientDocument}</span>}
                    </div>

                    {cl.removedAt && (
                      <div style={{ fontSize: "0.6875rem", color: "#f87171", marginTop: "0.375rem" }}>
                        Desvinculado: {cl.removalReason}
                      </div>
                    )}

                    <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.5rem", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "0.375rem" }}>
                      {!cl.removedAt ? (
                        <>
                          {!cl.isPrimary && (
                            <button
                              type="button"
                              onClick={() => handlePromotePrimaryClient(cl.id)}
                              style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", fontSize: "0.75rem" }}
                            >
                              Definir Principal
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClientRel(cl);
                              setEditClientRole(cl.role);
                              setEditClientNotes(cl.notes || "");
                              setEditClientModalOpen(true);
                            }}
                            style={{ background: "none", border: "none", color: "#93c5fd", cursor: "pointer", fontSize: "0.75rem" }}
                          >
                            Editar Papel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveClient(cl)}
                            style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "0.75rem" }}
                          >
                            Desvincular
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRestoreClient(cl.id)}
                          style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", fontSize: "0.75rem" }}
                        >
                          Restaurar Vínculo
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Metadados Técnicos */}
            <div className="form-card" style={{ marginTop: "1.5rem" }}>
              <h2 className="form-section-title">Controle do Dossiê</h2>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                <div>
                  <span>Abertura no Escritório:</span>{" "}
                  <strong style={{ color: "#e2e8f0" }}>{legalCase.openedAt}</strong>
                </div>
                {legalCase.filedAt && (
                  <div>
                    <span>Data de Distribuição:</span>{" "}
                    <strong style={{ color: "#e2e8f0" }}>{legalCase.filedAt}</strong>
                  </div>
                )}
                {legalCase.closedAt && (
                  <div>
                    <span>Data de Encerramento:</span>{" "}
                    <strong style={{ color: "#e2e8f0" }}>{legalCase.closedAt}</strong>
                  </div>
                )}
                <div>
                  <span>Versão do Dossiê:</span>{" "}
                  <strong style={{ color: "#e2e8f0" }}>v{legalCase.version}</strong>
                </div>
                <div>
                  <span>Origem:</span>{" "}
                  <strong style={{ color: "#e2e8f0" }}>{legalCase.source}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal de Arquivamento */}
        {archiveModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3 style={{ fontSize: "1.25rem", fontWeight: 600, color: "#fff", marginBottom: "0.75rem" }}>
                Arquivar Processo
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "1rem" }}>
                O arquivamento oculta o processo da listagem diária sem alterar seu status jurídico e sem destruir o histórico.
              </p>

              <div style={{ marginBottom: "1.25rem" }}>
                <label className="form-label" htmlFor="reasonInput">Justificativa do Arquivamento *</label>
                <textarea
                  id="reasonInput"
                  className="form-input"
                  rows={3}
                  placeholder="Ex: Acordo integralmente quitado e baixado no tribunal."
                  value={archiveReason}
                  onChange={(e) => setArchiveReason(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setArchiveModalOpen(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleArchive}
                  disabled={actionLoading || !archiveReason.trim()}
                  style={{ background: "#ef4444" }}
                >
                  {actionLoading ? "Arquivando..." : "Confirmar Arquivamento"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Vincular Cliente */}
        {addClientModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3 style={{ fontSize: "1.25rem", fontWeight: 600, color: "#fff", marginBottom: "0.75rem" }}>
                Vincular Cliente ao Processo
              </h3>
              <form onSubmit={handleAddClientSubmit}>
                <div style={{ marginBottom: "1rem" }}>
                  <label className="form-label" htmlFor="newClientSelect">Cliente *</label>
                  <select
                    id="newClientSelect"
                    className="form-input"
                    value={newClientId}
                    onChange={(e) => setNewClientId(e.target.value)}
                    required
                  >
                    {clientsList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name || c.companyName || c.id}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: "1rem" }}>
                  <label className="form-label" htmlFor="newClientRoleInput">Papel / Qualificação *</label>
                  <input
                    id="newClientRoleInput"
                    type="text"
                    className="form-input"
                    value={newClientRole}
                    onChange={(e) => setNewClientRole(e.target.value)}
                    placeholder="Ex: represented, assistido, autor"
                    required
                  />
                </div>

                <div style={{ marginBottom: "1rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#e2e8f0", fontSize: "0.875rem" }}>
                    <input
                      type="checkbox"
                      checked={newClientIsPrimary}
                      onChange={(e) => setNewClientIsPrimary(e.target.checked)}
                    />
                    Definir como Cliente Principal da Demanda
                  </label>
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label className="form-label" htmlFor="newClientNotesInput">Observações</label>
                  <input
                    id="newClientNotesInput"
                    type="text"
                    className="form-input"
                    value={newClientNotes}
                    onChange={(e) => setNewClientNotes(e.target.value)}
                    placeholder="Notas internas contextuais"
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setAddClientModalOpen(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={actionLoading || !newClientId}
                  >
                    {actionLoading ? "Salvando..." : "Vincular Cliente"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Editar Papel do Cliente */}
        {editClientModalOpen && editingClientRel && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3 style={{ fontSize: "1.25rem", fontWeight: 600, color: "#fff", marginBottom: "0.75rem" }}>
                Editar Vínculo do Cliente
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "1rem" }}>
                Cliente: <strong>{editingClientRel.clientName || "Cliente"}</strong>
              </p>
              <form onSubmit={handleEditClientSubmit}>
                <div style={{ marginBottom: "1rem" }}>
                  <label className="form-label" htmlFor="editClientRoleInput">Papel / Qualificação *</label>
                  <input
                    id="editClientRoleInput"
                    type="text"
                    className="form-input"
                    value={editClientRole}
                    onChange={(e) => setEditClientRole(e.target.value)}
                    required
                  />
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label className="form-label" htmlFor="editClientNotesInput">Observações</label>
                  <input
                    id="editClientNotesInput"
                    type="text"
                    className="form-input"
                    value={editClientNotes}
                    onChange={(e) => setEditClientNotes(e.target.value)}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setEditClientModalOpen(false);
                      setEditingClientRel(null);
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={actionLoading || !editClientRole.trim()}
                  >
                    {actionLoading ? "Salvando..." : "Salvar Alterações"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Adicionar Parte */}
        {addPartyModalOpen && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 560 }}>
              <h3 style={{ fontSize: "1.25rem", fontWeight: 600, color: "#fff", marginBottom: "0.75rem" }}>
                Adicionar Parte ao Processo
              </h3>
              <form onSubmit={handleAddPartySubmit}>
                <div style={{ display: "flex", gap: "1.5rem", marginBottom: "1rem" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#e2e8f0", fontSize: "0.875rem" }}>
                    <input
                      type="radio"
                      name="partyTypeSelect"
                      checked={!partyIsLinked}
                      onChange={() => setPartyIsLinked(false)}
                    />
                    Parte Externa
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", color: "#e2e8f0", fontSize: "0.875rem" }}>
                    <input
                      type="radio"
                      name="partyTypeSelect"
                      checked={partyIsLinked}
                      onChange={() => setPartyIsLinked(true)}
                    />
                    Vincular a Cliente Existente
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label className="form-label" htmlFor="partySideSelect">Polo da Parte *</label>
                    <select
                      id="partySideSelect"
                      className="form-input"
                      value={partySide}
                      onChange={(e) => setPartySide(e.target.value as "represented" | "opposing" | "third_party")}
                    >
                      <option value="represented">Polo Representado / Assistido</option>
                      <option value="opposing">Polo Oposto / Adverso</option>
                      <option value="third_party">Terceiro / Interveniente</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label" htmlFor="partyRoleInput">Papel Processual *</label>
                    <input
                      id="partyRoleInput"
                      type="text"
                      className="form-input"
                      value={partyRole}
                      onChange={(e) => setPartyRole(e.target.value)}
                      placeholder="Ex: autor, reu, reconvinte"
                      required
                    />
                  </div>
                </div>

                {partyIsLinked ? (
                  <div style={{ marginBottom: "1rem" }}>
                    <label className="form-label" htmlFor="partyClientSelect">Cliente Vinculado *</label>
                    <select
                      id="partyClientSelect"
                      className="form-input"
                      value={partyClientId}
                      onChange={(e) => setPartyClientId(e.target.value)}
                      required
                    >
                      {clientsList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name || c.companyName || c.id}
                        </option>
                      ))}
                    </select>
                    <div style={{ marginTop: "0.5rem" }}>
                      <label className="form-label" htmlFor="partyDisplayNameContext">Nome Contextual (Opcional)</label>
                      <input
                        id="partyDisplayNameContext"
                        type="text"
                        className="form-input"
                        value={partyDisplayName}
                        onChange={(e) => setPartyDisplayName(e.target.value)}
                        placeholder="Deixe em branco para usar o nome canônico do cliente"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "1rem", marginBottom: "1rem" }}>
                      <div>
                        <label className="form-label" htmlFor="partyPersonTypeSelect">Tipo de Pessoa *</label>
                        <select
                          id="partyPersonTypeSelect"
                          className="form-input"
                          value={partyPersonType}
                          onChange={(e) => setPartyPersonType(e.target.value as "individual" | "legal_entity")}
                        >
                          <option value="individual">Pessoa Física</option>
                          <option value="legal_entity">Pessoa Jurídica</option>
                        </select>
                      </div>

                      <div>
                        <label className="form-label" htmlFor="partyDisplayNameInput">Nome / Razão Social *</label>
                        <input
                          id="partyDisplayNameInput"
                          type="text"
                          className="form-input"
                          value={partyDisplayName}
                          onChange={(e) => setPartyDisplayName(e.target.value)}
                          placeholder="Nome completo da parte"
                          required
                        />
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "1rem", marginBottom: "1rem" }}>
                      <div>
                        <label className="form-label" htmlFor="partyDocTypeSelect">Tipo Doc</label>
                        <select
                          id="partyDocTypeSelect"
                          className="form-input"
                          value={partyDocType}
                          onChange={(e) => setPartyDocType(e.target.value as "cpf" | "cnpj" | "")}
                        >
                          <option value="">Sem Documento</option>
                          <option value="cpf">CPF</option>
                          <option value="cnpj">CNPJ</option>
                        </select>
                      </div>

                      <div>
                        <label className="form-label" htmlFor="partyDocInput">Documento</label>
                        <input
                          id="partyDocInput"
                          type="text"
                          className="form-input"
                          value={partyDocument}
                          onChange={(e) => setPartyDocument(e.target.value)}
                          placeholder={partyDocType === "cnpj" ? "00.000.000/0000-00" : "000.000.000-00"}
                          disabled={!partyDocType}
                        />
                      </div>
                    </div>
                  </>
                )}

                <div style={{ marginBottom: "1.25rem" }}>
                  <label className="form-label" htmlFor="partyNotesInput">Observações</label>
                  <input
                    id="partyNotesInput"
                    type="text"
                    className="form-input"
                    value={partyNotes}
                    onChange={(e) => setPartyNotes(e.target.value)}
                    placeholder="Notas internas contextuais"
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setAddPartyModalOpen(false)}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={actionLoading || (!partyIsLinked && !partyDisplayName.trim()) || (partyIsLinked && !partyClientId)}
                  >
                    {actionLoading ? "Salvando..." : "Adicionar Parte"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal de Editar Parte */}
        {editPartyModalOpen && editingParty && (
          <div className="modal-backdrop">
            <div className="modal-card">
              <h3 style={{ fontSize: "1.25rem", fontWeight: 600, color: "#fff", marginBottom: "0.75rem" }}>
                Editar Parte
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "1rem" }}>
                Parte: <strong>{editingParty.displayName}</strong>
              </p>
              <form onSubmit={handleEditPartySubmit}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem", marginBottom: "1rem" }}>
                  <div>
                    <label className="form-label" htmlFor="editPartySideSelect">Polo da Parte *</label>
                    <select
                      id="editPartySideSelect"
                      className="form-input"
                      value={editPartySide}
                      onChange={(e) => setEditPartySide(e.target.value as "represented" | "opposing" | "third_party")}
                    >
                      <option value="represented">Polo Representado / Assistido</option>
                      <option value="opposing">Polo Oposto / Adverso</option>
                      <option value="third_party">Terceiro / Interveniente</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label" htmlFor="editPartyRoleInput">Papel Processual *</label>
                    <input
                      id="editPartyRoleInput"
                      type="text"
                      className="form-input"
                      value={editPartyRole}
                      onChange={(e) => setEditPartyRole(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label className="form-label" htmlFor="editPartyNotesInput">Observações</label>
                  <input
                    id="editPartyNotesInput"
                    type="text"
                    className="form-input"
                    value={editPartyNotes}
                    onChange={(e) => setEditPartyNotes(e.target.value)}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setEditPartyModalOpen(false);
                      setEditingParty(null);
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={actionLoading || !editPartyRole.trim()}
                  >
                    {actionLoading ? "Salvando..." : "Salvar Alterações"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
