"use client";

import { use, useState } from "react";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";

export default function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [isArchived, setIsArchived] = useState(false);
  const [archiveReason, setArchiveReason] = useState<string | null>(null);

  const handleArchive = () => {
    const reason = prompt("Informe o motivo do arquivamento operacional:");
    if (reason !== null) {
      setIsArchived(true);
      setArchiveReason(reason);
      alert("Cliente arquivado operacionalmente! O status da relação permanece inalterado.");
    }
  };

  const handleRestore = () => {
    if (confirm("Deseja restaurar este cliente para visibilidade operacional ativa?")) {
      setIsArchived(false);
      setArchiveReason(null);
      alert("Cliente restaurado com sucesso! O status da relação permanece inalterado.");
    }
  };

  return (
    <div className="app-container">
      <AppHeader />

      <main className="main-content" style={{ maxWidth: "1000px" }}>
        <div className="page-head">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
              <span className="badge-tag badge-active">Ativo</span>
              {isArchived ? (
                <span className="badge-tag badge-archived">Arquivado Operacionalmente</span>
              ) : (
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>● Operacionalmente Ativo</span>
              )}
            </div>
            <h1 className="page-title">Carlos Eduardo da Silva</h1>
            <p className="page-subtitle">Pessoa Física • Cadastrado em 20/09/2026 • ID: {id}</p>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link href="/clients" className="btn btn-secondary">
              Voltar
            </Link>
            <Link href={`/clients/${id}/edit`} className="btn btn-secondary">
              Editar Dados
            </Link>
            {isArchived ? (
              <button type="button" className="btn btn-secondary" onClick={handleRestore}>
                Restaurar Cliente
              </button>
            ) : (
              <button type="button" className="btn btn-danger" onClick={handleArchive}>
                Arquivar Cliente
              </button>
            )}
          </div>
        </div>

        {archiveReason && (
          <div className="notice-banner" style={{ borderColor: "#f87171", background: "rgba(239, 68, 68, 0.1)", color: "#fca5a5" }}>
            <span>📁</span>
            <div>
              <strong>Cliente Arquivado:</strong> Motivo: {archiveReason}.
              <br />
              <em>Nota jurídica: O status da relação contratual (Ativo) não foi alterado.</em>
            </div>
          </div>
        )}

        {/* Painel 1: Dados Gerais de Identificação */}
        <div className="form-card">
          <h2 className="form-section-title">Identificação do Cliente</h2>
          <div className="specs-grid">
            <div className="spec-item">
              <span className="spec-label">Classificação</span>
              <span className="spec-value">Pessoa Física (PF)</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Relação / Status</span>
              <span className="spec-value">Cliente Ativo</span>
            </div>
            <div className="spec-item">
              <span className="spec-label">CPF</span>
              <span className="spec-value" style={{ fontFamily: "monospace" }}>
                529.982.247-25
              </span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Data de Nascimento</span>
              <span className="spec-value">15/04/1985 (41 anos)</span>
            </div>
          </div>
        </div>

        {/* Painel 2: Contatos Cadastrados */}
        <div className="form-card">
          <h2 className="form-section-title">Contatos Vinculados</h2>
          <div className="table-wrapper">
            <table className="legal-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Contato</th>
                  <th>Identificação / Rótulo</th>
                  <th>Principal por Tipo</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>E-mail</td>
                  <td>carlos.silva@exemplo.com</td>
                  <td>Pessoal / Principal</td>
                  <td>
                    <span className="badge-tag badge-active">Principal (E-mail)</span>
                  </td>
                </tr>
                <tr>
                  <td>Celular</td>
                  <td>(11) 98765-4321</td>
                  <td>Celular Corporativo</td>
                  <td>
                    <span className="badge-tag badge-active">Principal (Celular)</span>
                  </td>
                </tr>
                <tr>
                  <td>Telefone Fixo</td>
                  <td>(11) 3214-5678</td>
                  <td>Escritório Residencial</td>
                  <td>
                    <span className="badge-tag badge-former">Secundário</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Painel 3: Endereços Cadastrados */}
        <div className="form-card">
          <h2 className="form-section-title">Endereços Cadastrados</h2>
          <div className="table-wrapper">
            <table className="legal-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Endereço Completo</th>
                  <th>CEP</th>
                  <th>Principal Único</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Residencial</td>
                  <td>Av. Paulista, 1000, Apto 42 - Bela Vista, São Paulo - SP, Brasil</td>
                  <td style={{ fontFamily: "monospace" }}>01310-100</td>
                  <td>
                    <span className="badge-tag badge-active">Principal do Cliente</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Painel 4: Observações e Metadados Técnicos */}
        <div className="form-card">
          <h2 className="form-section-title">Observações e Registro Técnico</h2>
          <div style={{ marginBottom: "1.5rem" }}>
            <span className="spec-label">Anotações Internas</span>
            <p style={{ marginTop: "0.25rem", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              Cliente com demanda cível contenciosa. Preferência de contato por e-mail e mensagens em horário comercial.
            </p>
          </div>

          <div className="specs-grid">
            <div className="spec-item">
              <span className="spec-label">ID Global do Cliente</span>
              <span className="spec-value" style={{ fontSize: "0.8125rem", fontFamily: "monospace" }}>
                {id}
              </span>
            </div>
            <div className="spec-item">
              <span className="spec-label">Rastreabilidade / Auditoria</span>
              <span className="spec-value" style={{ fontSize: "0.8125rem" }}>
                Eventos auditados com garantia de imutabilidade LGPD
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
