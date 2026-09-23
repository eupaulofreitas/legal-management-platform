"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import type { LegalCase, CaseStatus } from "@/domain/entities/legal-case";

const LEGAL_AREAS = [
  { value: "civil", label: "Cível" },
  { value: "family_successions", label: "Família e Sucessões" },
  { value: "consumer", label: "Consumidor" },
  { value: "labor", label: "Trabalhista" },
  { value: "social_security", label: "Previdenciário" },
  { value: "tax", label: "Tributário" },
  { value: "corporate", label: "Societário / Empresarial" },
  { value: "administrative", label: "Administrativo" },
  { value: "real_estate", label: "Imobiliário" },
  { value: "other", label: "Outras Áreas" },
];

export default function EditCasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const router = useRouter();
  const { id } = use(params);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasConflict, setHasConflict] = useState(false);

  // Campos do Caso
  const [currentVersion, setCurrentVersion] = useState<number>(1);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [status, setStatus] = useState<CaseStatus>("intake");
  const [phase, setPhase] = useState("");
  const [legalArea, setLegalArea] = useState("civil");
  const [caseClass, setCaseClass] = useState("");
  const [matterSubject, setMatterSubject] = useState("");
  const [courtSecrecy, setCourtSecrecy] = useState(false);
  const [accessClassification, setAccessClassification] = useState<"standard" | "restricted">("standard");
  const [caseValue, setCaseValue] = useState("");

  const [caseType, setCaseType] = useState<string>("judicial");
  const [processNumber, setProcessNumber] = useState("");
  const [authorityName, setAuthorityName] = useState("");
  const [authorityUnit, setAuthorityUnit] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("SP");
  const [city, setCity] = useState("");

  const applyCaseData = (c: LegalCase) => {
    setCurrentVersion(c.version);
    setTitle(c.title);
    setSummary(c.summary || "");
    setStatus(c.status);
    setPhase(c.phase || "");
    setLegalArea(c.legalArea);
    setCaseClass(c.caseClass || "");
    setMatterSubject(c.matterSubject || "");
    setCourtSecrecy(c.courtSecrecy);
    setAccessClassification(c.accessClassification);
    setCaseValue(c.caseValue || "");
    setCaseType(c.caseType);
    setProcessNumber(c.processNumber || "");
    setAuthorityName(c.authorityName || "");
    setAuthorityUnit(c.authorityUnit || "");
    setDistrict(c.district || "");
    setState(c.state || "SP");
    setCity(c.city || "");
  };

  useEffect(() => {
    let ignore = false;
    fetch(`/api/cases/${id}`, {
      headers: { Authorization: "Bearer dev-token" },
    })
      .then((res) => res.json())
      .then((json) => {
        if (ignore) return;
        if (json.status === "ok" && json.data) {
          applyCaseData(json.data);
        } else {
          setErrorMessage(json.error?.message || "Erro ao carregar dados do processo.");
        }
        setLoading(false);
      })
      .catch(() => {
        if (ignore) return;
        setErrorMessage("Erro de comunicação ao carregar o processo.");
        setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [id]);

  const handleReload = () => {
    setLoading(true);
    setErrorMessage(null);
    fetch(`/api/cases/${id}`, {
      headers: { Authorization: "Bearer dev-token" },
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.status === "ok" && json.data) {
          applyCaseData(json.data);
        } else {
          setErrorMessage(json.error?.message || "Erro ao carregar dados do processo.");
        }
        setLoading(false);
      })
      .catch(() => {
        setErrorMessage("Erro de comunicação ao carregar o processo.");
        setLoading(false);
      });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    const payload: Record<string, unknown> = {
      version: currentVersion,
      title: title.trim(),
      summary: summary.trim() || null,
      status,
      phase: phase.trim() || null,
      legalArea,
      caseClass: caseClass.trim() || null,
      matterSubject: matterSubject.trim() || null,
      courtSecrecy,
      accessClassification,
      caseValue: caseValue.trim() ? caseValue.trim() : null,
      processNumber: processNumber.trim() || null,
      authorityName: authorityName.trim() || null,
      authorityUnit: authorityUnit.trim() || null,
      district: district.trim() || null,
      state: state || null,
      city: city.trim() || null,
    };

    try {
      const res = await fetch(`/api/cases/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (res.status === 409 || json.error?.code === "CONCURRENT_MODIFICATION") {
        setHasConflict(true);
        setErrorMessage("O caso foi alterado por outro usuário. Atualize os dados antes de tentar novamente.");
      } else if (json.status === "ok" && json.data) {
        router.push(`/cases/${id}`);
      } else {
        setHasConflict(false);
        setErrorMessage(json.error?.message || "Falha ao salvar alterações do processo.");
      }
    } catch {
      setHasConflict(false);
      setErrorMessage("Erro de rede ao salvar processo.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-wrapper">
        <AppHeader />
        <main className="main-container" style={{ maxWidth: 840, textAlign: "center", padding: "4rem 0" }}>
          <p style={{ color: "var(--text-secondary)" }}>Carregando dados para edição...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 840 }}>
        <div style={{ marginBottom: "1.5rem" }}>
          <Link href={`/cases/${id}`} style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "0.875rem" }}>
            ← Voltar para o processo
          </Link>
          <h1 style={{ fontSize: "1.875rem", fontWeight: 700, color: "#fff", marginTop: "0.5rem" }}>
            Editar Processo
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
            Atualização dos dados cadastrais e parâmetros operacionais do dossiê.
          </p>
        </div>

        {errorMessage && (
          <div
            style={{
              marginBottom: "1.5rem",
              padding: "1rem",
              borderRadius: "8px",
              background: "rgba(239, 68, 68, 0.12)",
              border: "1px solid rgba(239, 68, 68, 0.4)",
              color: "#fca5a5",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
            }}
          >
            <div>{errorMessage}</div>
            {hasConflict && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setErrorMessage(null);
                  setHasConflict(false);
                  handleReload();
                }}
                style={{ fontSize: "0.8125rem", whiteSpace: "nowrap" }}
              >
                Recarregar dados do processo
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <h2 className="form-section-title">Dados Gerais</h2>

            <div style={{ marginBottom: "1rem" }}>
              <label className="form-label" htmlFor="title">Título do Caso *</label>
              <input
                id="title"
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="status">Status Operacional</label>
                <select
                  id="status"
                  className="form-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CaseStatus)}
                >
                  <option value="intake">Em Triagem</option>
                  <option value="active">Ativo</option>
                  <option value="suspended">Suspenso</option>
                  <option value="closed">Encerrado</option>
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="phase">Fase Processual</label>
                <input
                  id="phase"
                  type="text"
                  className="form-input"
                  placeholder="Ex: knowledge, appeal"
                  value={phase}
                  onChange={(e) => setPhase(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="legalArea">Área Jurídica</label>
                <select
                  id="legalArea"
                  className="form-input"
                  value={legalArea}
                  onChange={(e) => setLegalArea(e.target.value)}
                >
                  {LEGAL_AREAS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="caseClass">Classe Processual</label>
                <input
                  id="caseClass"
                  type="text"
                  className="form-input"
                  value={caseClass}
                  onChange={(e) => setCaseClass(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="matterSubject">Assunto</label>
                <input
                  id="matterSubject"
                  type="text"
                  className="form-input"
                  value={matterSubject}
                  onChange={(e) => setMatterSubject(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="caseValue">Valor da Causa (R$)</label>
                <input
                  id="caseValue"
                  type="text"
                  className="form-input"
                  value={caseValue}
                  onChange={(e) => setCaseValue(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="accessClassification">Classificação de Acesso</label>
                <select
                  id="accessClassification"
                  className="form-input"
                  value={accessClassification}
                  onChange={(e) => setAccessClassification(e.target.value as "standard" | "restricted")}
                >
                  <option value="standard">Padrão</option>
                  <option value="restricted">Restrito (Metadado de Sigilo)</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: "1rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", color: "#e2e8f0", fontSize: "0.875rem" }}>
                <input
                  type="checkbox"
                  checked={courtSecrecy}
                  onChange={(e) => setCourtSecrecy(e.target.checked)}
                />
                <span>🔒 Trâmite em Segredo de Justiça</span>
              </label>
            </div>

            <div>
              <label className="form-label" htmlFor="summary">Objeto / Resumo</label>
              <textarea
                id="summary"
                className="form-input"
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>
          </div>

          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <h2 className="form-section-title">Dados de Tramitação / Órgão</h2>

            <div style={{ marginBottom: "1rem" }}>
              <label className="form-label" htmlFor="processNumber">Número do Processo</label>
              <input
                id="processNumber"
                type="text"
                className="form-input"
                value={processNumber}
                onChange={(e) => setProcessNumber(e.target.value)}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="authorityName">
                  {caseType === "judicial" ? "Tribunal" : "Órgão"}
                </label>
                <input
                  id="authorityName"
                  type="text"
                  className="form-input"
                  value={authorityName}
                  onChange={(e) => setAuthorityName(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="authorityUnit">
                  {caseType === "judicial" ? "Vara / Órgão Julgador" : "Unidade Administrativa"}
                </label>
                <input
                  id="authorityUnit"
                  type="text"
                  className="form-input"
                  value={authorityUnit}
                  onChange={(e) => setAuthorityUnit(e.target.value)}
                />
              </div>
            </div>

            {caseType === "judicial" && (
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "1rem" }}>
                <div>
                  <label className="form-label" htmlFor="district">Comarca / Foro</label>
                  <input
                    id="district"
                    type="text"
                    className="form-input"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="city">Cidade</label>
                  <input
                    id="city"
                    type="text"
                    className="form-input"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="state">UF</label>
                  <input
                    id="state"
                    type="text"
                    className="form-input"
                    value={state}
                    maxLength={2}
                    onChange={(e) => setState(e.target.value.toUpperCase())}
                  />
                </div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem" }}>
            <Link href={`/cases/${id}`} className="btn btn-secondary">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
