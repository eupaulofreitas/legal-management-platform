"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";

interface SubjectFormState {
  role: "prospective_client" | "opposing_party" | "related_party" | "other";
  personType: "individual" | "legal_entity";
  name: string;
  document: string;
  documentType: "cpf" | "cnpj" | "";
  email: string;
  phone: string;
  notes: string;
}

const initialSubject: SubjectFormState = {
  role: "prospective_client",
  personType: "individual",
  name: "",
  document: "",
  documentType: "cpf",
  email: "",
  phone: "",
  notes: "",
};

export default function NewConflictCheckPage() {
  const router = useRouter();
  const [matterDescription, setMatterDescription] = useState("");
  const [subjects, setSubjects] = useState<SubjectFormState[]>([initialSubject]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSubject = () => {
    setSubjects([
      ...subjects,
      {
        role: "opposing_party",
        personType: "legal_entity",
        name: "",
        document: "",
        documentType: "cnpj",
        email: "",
        phone: "",
        notes: "",
      },
    ]);
  };

  const handleRemoveSubject = (index: number) => {
    if (subjects.length <= 1) return;
    setSubjects(subjects.filter((_, i) => i !== index));
  };

  const handleSubjectChange = (
    index: number,
    field: keyof SubjectFormState,
    value: string
  ) => {
    const updated = [...subjects];
    const item = { ...updated[index] } as SubjectFormState;

    if (field === "personType") {
      item.personType = value as "individual" | "legal_entity";
      item.documentType = value === "individual" ? "cpf" : "cnpj";
    } else if (field === "role") {
      item.role = value as SubjectFormState["role"];
    } else if (field === "documentType") {
      item.documentType = value as "cpf" | "cnpj" | "";
    } else {
      item[field] = value;
    }

    updated[index] = item;
    setSubjects(updated);
  };

  const handleSubmit = async (autoRun: boolean) => {
    setSubmitting(true);
    setError(null);

    try {
      // Formata os subjects para envio
      const formattedSubjects = subjects.map((s) => ({
        role: s.role,
        personType: s.personType,
        name: s.name.trim(),
        document: s.document.trim() || undefined,
        documentType: s.document.trim() ? s.documentType || undefined : undefined,
        email: s.email.trim() || undefined,
        phone: s.phone.trim() || undefined,
        notes: s.notes.trim() || undefined,
      }));

      // 1. Criação do Rascunho via POST /api/conflict-checks
      const res = await fetch("/api/conflict-checks", {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          matterDescription: matterDescription.trim(),
          subjects: formattedSubjects,
        }),
      });

      const json = await res.json();
      if (json.status !== "ok" || !json.data) {
        throw new Error(json.error?.message || "Falha ao salvar verificação.");
      }

      const checkId = json.data.id;

      // 2. Se o usuário escolheu "Salvar e Verificar", dispara a execução determinística
      if (autoRun) {
        const runRes = await fetch(`/api/conflict-checks/${checkId}/run`, {
          method: "POST",
          headers: {
            Authorization: "Bearer dev-token",
          },
        });
        const runJson = await runRes.json();
        if (runJson.status !== "ok") {
          // Mesmo que a busca falhe, o rascunho foi salvo; redireciona para a página de detalhes
          router.push(`/conflict-checks/${checkId}`);
          return;
        }
      }

      router.push(`/conflict-checks/${checkId}`);
    } catch (err) {
      setError((err as Error).message || "Ocorreu um erro ao salvar a verificação.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 840 }}>
        <div style={{ marginBottom: "2rem" }}>
          <Link href="/conflict-checks" style={{ color: "var(--accent-indigo)", textDecoration: "none", fontSize: "0.875rem" }}>
            ← Voltar para listagem
          </Link>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, color: "#fff", marginTop: "0.5rem" }}>
            Nova Consulta Preventiva de Conflito
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9375rem" }}>
            Cadastre o objeto sumário da consulta e as partes sob avaliação cadastral.
          </p>
        </div>

        {error && (
          <div style={{ padding: "1rem", background: "rgba(239, 68, 68, 0.15)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: "8px", color: "#f87171", marginBottom: "1.5rem" }}>
            {error}
          </div>
        )}

        <div className="form-card">
          <div className="form-section-title">
            <span>1. Contexto da Demanda / Assunto</span>
          </div>

          <div style={{ marginBottom: "1.5rem" }}>
            <label className="form-label">Descrição Sumária da Oportunidade / Assunto *</label>
            <textarea
              rows={3}
              value={matterDescription}
              onChange={(e) => setMatterDescription(e.target.value)}
              placeholder="Ex: Consulta prévia para assessoria na aquisição societária da Indústria Alimentícia Beta Ltda."
              style={{
                width: "100%",
                padding: "0.75rem",
                background: "rgba(0,0,0,0.25)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "8px",
                color: "#fff",
                fontSize: "0.875rem",
                resize: "vertical",
              }}
            />
          </div>

          <div className="form-section-title" style={{ marginTop: "2rem" }}>
            <span>2. Partes Envolvidas na Consulta (Subjects)</span>
            <button
              type="button"
              onClick={handleAddSubject}
              style={{
                padding: "0.375rem 0.75rem",
                background: "rgba(99, 102, 241, 0.15)",
                border: "1px solid rgba(99, 102, 241, 0.3)",
                borderRadius: "6px",
                color: "#818cf8",
                cursor: "pointer",
                fontSize: "0.8125rem",
              }}
            >
              + Adicionar Parte
            </button>
          </div>

          {subjects.map((subject, idx) => (
            <div key={idx} className="item-repeater">
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1rem" }}>
                <span style={{ fontSize: "0.875rem", fontWeight: 600, color: "#fff" }}>
                  Parte #{idx + 1}
                </span>
                {subjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSubject(idx)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#f87171",
                      cursor: "pointer",
                      fontSize: "0.8125rem",
                    }}
                  >
                    ✕ Remover
                  </button>
                )}
              </div>

              <div className="form-grid-2">
                <div>
                  <label className="form-label">Papel na Consulta *</label>
                  <select
                    value={subject.role}
                    onChange={(e) => handleSubjectChange(idx, "role", e.target.value)}
                    style={{
                      width: "100%",
                      padding: "0.625rem",
                      background: "var(--bg-secondary)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  >
                    <option value="prospective_client">Cliente Candidato (Proponente)</option>
                    <option value="opposing_party">Parte Adversária (Adversa)</option>
                    <option value="related_party">Parte Relacionada (Sócio/Coligada/Fiador)</option>
                    <option value="other">Outros Intervenientes</option>
                  </select>
                </div>

                <div>
                  <label className="form-label">Tipo de Pessoa *</label>
                  <select
                    value={subject.personType}
                    onChange={(e) => handleSubjectChange(idx, "personType", e.target.value)}
                    style={{
                      width: "100%",
                      padding: "0.625rem",
                      background: "var(--bg-secondary)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  >
                    <option value="individual">Pessoa Física (PF)</option>
                    <option value="legal_entity">Pessoa Jurídica (PJ)</option>
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div>
                  <label className="form-label">Nome Completo ou Razão Social *</label>
                  <input
                    type="text"
                    value={subject.name}
                    onChange={(e) => handleSubjectChange(idx, "name", e.target.value)}
                    placeholder="Ex: João da Silva ou Silva Engenharia Ltda"
                    style={{
                      width: "100%",
                      padding: "0.625rem",
                      background: "rgba(0,0,0,0.2)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  />
                </div>

                <div>
                  <label className="form-label">
                    {subject.personType === "individual" ? "CPF (11 dígitos, opcional)" : "CNPJ (14 dígitos, opcional)"}
                  </label>
                  <input
                    type="text"
                    value={subject.document}
                    onChange={(e) => handleSubjectChange(idx, "document", e.target.value)}
                    placeholder={subject.personType === "individual" ? "000.000.000-00" : "00.000.000/0001-00"}
                    style={{
                      width: "100%",
                      padding: "0.625rem",
                      background: "rgba(0,0,0,0.2)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div>
                  <label className="form-label">E-mail (opcional para busca de contatos)</label>
                  <input
                    type="email"
                    value={subject.email}
                    onChange={(e) => handleSubjectChange(idx, "email", e.target.value)}
                    placeholder="contato@exemplo.com.br"
                    style={{
                      width: "100%",
                      padding: "0.625rem",
                      background: "rgba(0,0,0,0.2)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  />
                </div>

                <div>
                  <label className="form-label">Telefone (opcional para busca de contatos)</label>
                  <input
                    type="text"
                    value={subject.phone}
                    onChange={(e) => handleSubjectChange(idx, "phone", e.target.value)}
                    placeholder="(11) 98888-7777"
                    style={{
                      width: "100%",
                      padding: "0.625rem",
                      background: "rgba(0,0,0,0.2)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "6px",
                      color: "#fff",
                    }}
                  />
                </div>
              </div>
            </div>
          ))}

          {/* Botões de Ação */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem", marginTop: "2rem" }}>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(false)}
              style={{
                padding: "0.75rem 1.5rem",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid var(--border-subtle)",
                borderRadius: "8px",
                color: "#fff",
                cursor: submitting ? "not-allowed" : "pointer",
                fontWeight: 500,
              }}
            >
              Salvar como Rascunho
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit(true)}
              style={{
                padding: "0.75rem 1.5rem",
                background: "var(--accent-indigo)",
                border: "none",
                borderRadius: "8px",
                color: "#fff",
                cursor: submitting ? "not-allowed" : "pointer",
                fontWeight: 600,
              }}
            >
              {submitting ? "Processando..." : "Salvar e Verificar"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
