"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppHeader } from "@/components/layout/app-header";
import type { CaseType } from "@/domain/entities/legal-case";
import type { Client } from "@/domain/entities/client";

interface PartyInput {
  side: "represented" | "opposing" | "third_party";
  proceduralRole: string;
  personType: "individual" | "legal_entity";
  displayName: string;
  documentType?: "cpf" | "cnpj";
  document?: string;
}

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

export default function NewCasePage() {
  const router = useRouter();

  // Tipo de Demanda
  const [caseType, setCaseType] = useState<CaseType>("judicial");

  // Dados Básicos
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [legalArea, setLegalArea] = useState("civil");
  const [caseClass, setCaseClass] = useState("");
  const [matterSubject, setMatterSubject] = useState("");
  const [courtSecrecy, setCourtSecrecy] = useState(false);
  const [accessClassification, setAccessClassification] = useState<"standard" | "restricted">("standard");
  const [caseValue, setCaseValue] = useState("");

  // Dados Processuais (Judicial)
  const [processNumber, setProcessNumber] = useState("");
  const [authorityName, setAuthorityName] = useState("");
  const [authorityUnit, setAuthorityUnit] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("SP");
  const [city, setCity] = useState("");

  // Dados Administrativos
  const [adminNumber, setAdminNumber] = useState("");
  const [adminSphere, setAdminSphere] = useState<"federal" | "state" | "municipal" | "other">("federal");

  // Cliente Principal
  const [clientsList, setClientsList] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [clientRole, setClientRole] = useState("represented");

  // Partes Adicionais
  const [parties, setParties] = useState<PartyInput[]>([
    {
      side: "opposing",
      proceduralRole: "reu",
      personType: "individual",
      displayName: "",
      documentType: "cpf",
      document: "",
    },
  ]);

  const [loadingClients, setLoadingClients] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/clients?limit=100&archived=all", {
      headers: { Authorization: "Bearer dev-token" },
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.status === "ok" && json.data) {
          const items: Client[] = json.data.items || [];
          setClientsList(items);
          if (items.length > 0 && items[0]) {
            setSelectedClientId(items[0].id);
          }
        }
        setLoadingClients(false);
      })
      .catch(() => {
        setLoadingClients(false);
      });
  }, []);

  const handleAddParty = () => {
    setParties([
      ...parties,
      {
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "",
        documentType: "cpf",
        document: "",
      },
    ]);
  };

  const handleRemoveParty = (index: number) => {
    setParties(parties.filter((_, idx) => idx !== index));
  };

  const handleUpdateParty = (index: number, field: keyof PartyInput, value: unknown) => {
    setParties(
      parties.map((p, idx) => {
        if (idx === index) {
          const updated = { ...p, [field]: value };
          if (field === "personType") {
            updated.documentType = value === "individual" ? "cpf" : "cnpj";
          }
          return updated;
        }
        return p;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage("O título do caso é obrigatório.");
      return;
    }
    if (!selectedClientId) {
      setErrorMessage("É obrigatório selecionar um cliente principal.");
      return;
    }

    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        caseType,
        status: "intake",
        legalArea,
        title: title.trim(),
        summary: summary.trim() || null,
        caseClass: caseClass.trim() || null,
        matterSubject: matterSubject.trim() || null,
        clientId: selectedClientId,
        clientRole,
        courtSecrecy,
        accessClassification,
        caseValue: caseValue.trim() ? caseValue.trim() : null,
      };

      if (caseType === "judicial") {
        if (processNumber.trim()) {
          payload["numberingSystem"] = "cnj";
          payload["processNumber"] = processNumber.trim();
        }
        payload["authorityName"] = authorityName.trim() || null;
        payload["authorityUnit"] = authorityUnit.trim() || null;
        payload["district"] = district.trim() || null;
        payload["state"] = state || null;
        payload["city"] = city.trim() || null;
      } else if (caseType === "administrative") {
        if (adminNumber.trim()) {
          payload["numberingSystem"] = "administrative";
          payload["processNumber"] = adminNumber.trim();
        }
        payload["authorityName"] = authorityName.trim() || null;
        payload["authorityUnit"] = authorityUnit.trim() || null;
        payload["administrativeSphere"] = adminSphere;
      }

      // Filtra partes com nomes preenchidos
      const validParties = parties
        .filter((p) => p.displayName.trim().length > 0)
        .map((p) => ({
          side: p.side,
          proceduralRole: p.proceduralRole.trim(),
          personType: p.personType,
          displayName: p.displayName.trim(),
          documentType: p.document ? p.documentType : null,
          document: p.document?.trim() || null,
        }));

      if (validParties.length > 0) {
        payload["parties"] = validParties;
      }

      const res = await fetch("/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer dev-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (json.status === "ok" && json.data) {
        router.push(`/cases/${json.data.id}`);
      } else {
        setErrorMessage(json.error?.message || "Erro ao cadastrar caso.");
      }
    } catch {
      setErrorMessage("Erro de comunicação ao salvar o caso.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-wrapper">
      <AppHeader />

      <main className="main-container" style={{ maxWidth: 840 }}>
        <div style={{ marginBottom: "1.5rem" }}>
          <Link href="/cases" style={{ color: "var(--text-secondary)", textDecoration: "none", fontSize: "0.875rem" }}>
            ← Voltar para listagem de processos
          </Link>
          <h1 style={{ fontSize: "1.875rem", fontWeight: 700, color: "#fff", marginTop: "0.5rem" }}>
            Novo Processo / Caso Jurídico
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
            Preencha os dados da demanda para iniciar o dossiê com integridade e rastreabilidade.
          </p>
        </div>

        {errorMessage && (
          <div className="badge badge-conflict" style={{ marginBottom: "1.5rem", padding: "1rem", borderRadius: "8px" }}>
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* 1. Seleção do Tipo de Caso */}
          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <h2 className="form-section-title">1. Tipo de Demanda</h2>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
              <button
                type="button"
                className={`case-type-btn ${caseType === "judicial" ? "active" : ""}`}
                onClick={() => setCaseType("judicial")}
              >
                <div style={{ fontSize: "1.25rem", marginBottom: "0.25rem" }}>⚖️</div>
                <strong>Judicial</strong>
                <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: "0.25rem 0 0 0" }}>
                  Ação distribuída ou a ajuizar perante o Poder Judiciário.
                </p>
              </button>

              <button
                type="button"
                className={`case-type-btn ${caseType === "administrative" ? "active" : ""}`}
                onClick={() => setCaseType("administrative")}
              >
                <div style={{ fontSize: "1.25rem", marginBottom: "0.25rem" }}>🏛️</div>
                <strong>Administrativo</strong>
                <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: "0.25rem 0 0 0" }}>
                  Receita Federal, INSS, CADE, PROCON ou sindicâncias.
                </p>
              </button>

              <button
                type="button"
                className={`case-type-btn ${caseType === "extrajudicial" ? "active" : ""}`}
                onClick={() => setCaseType("extrajudicial")}
              >
                <div style={{ fontSize: "1.25rem", marginBottom: "0.25rem" }}>📜</div>
                <strong>Extrajudicial</strong>
                <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: "0.25rem 0 0 0" }}>
                  Consultoria, pareceres, acordos e elaboração contratual.
                </p>
              </button>
            </div>
          </div>

          {/* 2. Cliente Principal */}
          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <h2 className="form-section-title">2. Cliente do Escritório</h2>
            <p style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "1rem" }}>
              Todo caso ativo exige a vinculação de pelo menos um cliente representado como principal.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="clientId">Cliente Principal *</label>
                {loadingClients ? (
                  <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>Carregando clientes...</div>
                ) : (
                  <select
                    id="clientId"
                    className="form-input"
                    value={selectedClientId}
                    onChange={(e) => setSelectedClientId(e.target.value)}
                    required
                  >
                    <option value="">Selecione o cliente...</option>
                    {clientsList.map((cl) => (
                      <option key={cl.id} value={cl.id}>
                        {cl.name || cl.companyName} {cl.cpf ? `(${cl.cpf})` : cl.cnpj ? `(${cl.cnpj})` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="form-label" htmlFor="clientRole">Papel de Representação</label>
                <select
                  id="clientRole"
                  className="form-input"
                  value={clientRole}
                  onChange={(e) => setClientRole(e.target.value)}
                >
                  <option value="represented">Representado Principal</option>
                  <option value="co_client">Co-contratante</option>
                  <option value="interested">Interessado</option>
                </select>
              </div>
            </div>
          </div>

          {/* 3. Dados Gerais do Caso */}
          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <h2 className="form-section-title">3. Dados da Causa</h2>

            <div style={{ marginBottom: "1rem" }}>
              <label className="form-label" htmlFor="title">Título do Caso *</label>
              <input
                id="title"
                type="text"
                className="form-input"
                placeholder="Ex: Ação de Cobrança - Empresa Alpha vs Fornecedor Beta"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="legalArea">Área Jurídica *</label>
                <select
                  id="legalArea"
                  className="form-input"
                  value={legalArea}
                  onChange={(e) => setLegalArea(e.target.value)}
                  required
                >
                  {LEGAL_AREAS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="caseValue">Valor da Causa / Referência (R$)</label>
                <input
                  id="caseValue"
                  type="text"
                  className="form-input"
                  placeholder="0.00"
                  value={caseValue}
                  onChange={(e) => setCaseValue(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="caseClass">Classe / Procedimento</label>
                <input
                  id="caseClass"
                  type="text"
                  className="form-input"
                  placeholder="Ex: Procedimento Comum Cível"
                  value={caseClass}
                  onChange={(e) => setCaseClass(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="matterSubject">Assunto Principal</label>
                <input
                  id="matterSubject"
                  type="text"
                  className="form-input"
                  placeholder="Ex: Rescisão contratual e indenização"
                  value={matterSubject}
                  onChange={(e) => setMatterSubject(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
              <div>
                <label className="form-label" htmlFor="accessClassification">Classificação de Acesso Interna</label>
                <select
                  id="accessClassification"
                  className="form-input"
                  value={accessClassification}
                  onChange={(e) => setAccessClassification(e.target.value as "standard" | "restricted")}
                >
                  <option value="standard">Padrão</option>
                  <option value="restricted">Restrito (Metadado de Sigilo Interno)</option>
                </select>
              </div>

              <div style={{ display: "flex", alignItems: "center", marginTop: "1.75rem" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", color: "#e2e8f0", fontSize: "0.875rem" }}>
                  <input
                    type="checkbox"
                    checked={courtSecrecy}
                    onChange={(e) => setCourtSecrecy(e.target.checked)}
                  />
                  <span>🔒 Trâmite em Segredo de Justiça</span>
                </label>
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="summary">Resumo / Objeto do Caso</label>
              <textarea
                id="summary"
                className="form-input"
                rows={3}
                placeholder="Breve descrição dos fatos e histórico preliminar..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>
          </div>

          {/* 4. Dados Processuais Conforme Tipo */}
          {caseType === "judicial" && (
            <div className="form-card" style={{ marginBottom: "1.5rem" }}>
              <h2 className="form-section-title">4. Dados do Processo Judicial</h2>

              <div style={{ marginBottom: "1rem" }}>
                <label className="form-label" htmlFor="processNumber">Número do Processo (Padrão CNJ)</label>
                <input
                  id="processNumber"
                  type="text"
                  className="form-input"
                  placeholder="0000000-00.0000.0.00.0000 (deixe em branco se ainda não distribuído)"
                  value={processNumber}
                  onChange={(e) => setProcessNumber(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem", marginBottom: "1rem" }}>
                <div>
                  <label className="form-label" htmlFor="authorityName">Tribunal</label>
                  <input
                    id="authorityName"
                    type="text"
                    className="form-input"
                    placeholder="Ex: TJSP, TRT-2, TRF-3"
                    value={authorityName}
                    onChange={(e) => setAuthorityName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="authorityUnit">Vara / Órgão Julgador</label>
                  <input
                    id="authorityUnit"
                    type="text"
                    className="form-input"
                    placeholder="Ex: 12ª Vara Cível Central"
                    value={authorityUnit}
                    onChange={(e) => setAuthorityUnit(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: "1rem" }}>
                <div>
                  <label className="form-label" htmlFor="district">Comarca / Foro</label>
                  <input
                    id="district"
                    type="text"
                    className="form-input"
                    placeholder="Ex: Comarca da Capital"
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
                    placeholder="Ex: São Paulo"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="state">UF</label>
                  <select
                    id="state"
                    className="form-input"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  >
                    <option value="SP">SP</option>
                    <option value="RJ">RJ</option>
                    <option value="MG">MG</option>
                    <option value="RS">RS</option>
                    <option value="PR">PR</option>
                    <option value="SC">SC</option>
                    <option value="BA">BA</option>
                    <option value="DF">DF</option>
                    <option value="GO">GO</option>
                    <option value="PE">PE</option>
                    <option value="CE">CE</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {caseType === "administrative" && (
            <div className="form-card" style={{ marginBottom: "1.5rem" }}>
              <h2 className="form-section-title">4. Dados do Procedimento Administrativo</h2>

              <div style={{ marginBottom: "1rem" }}>
                <label className="form-label" htmlFor="adminNumber">Número Administrativo</label>
                <input
                  id="adminNumber"
                  type="text"
                  className="form-input"
                  placeholder="Ex: 10166.720123/2023-45"
                  value={adminNumber}
                  onChange={(e) => setAdminNumber(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1rem" }}>
                <div>
                  <label className="form-label" htmlFor="adminOrgan">Órgão Público</label>
                  <input
                    id="adminOrgan"
                    type="text"
                    className="form-input"
                    placeholder="Ex: Receita Federal, INSS"
                    value={authorityName}
                    onChange={(e) => setAuthorityName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="adminUnit">Unidade Administrativa</label>
                  <input
                    id="adminUnit"
                    type="text"
                    className="form-input"
                    placeholder="Ex: DRF Campinas, Agência Central"
                    value={authorityUnit}
                    onChange={(e) => setAuthorityUnit(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="adminSphere">Esfera Administrativa</label>
                  <select
                    id="adminSphere"
                    className="form-input"
                    value={adminSphere}
                    onChange={(e) => setAdminSphere(e.target.value as "federal" | "state" | "municipal" | "other")}
                  >
                    <option value="federal">Federal</option>
                    <option value="state">Estadual</option>
                    <option value="municipal">Municipal</option>
                    <option value="other">Outra</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 5. Partes Preliminares */}
          <div className="form-card" style={{ marginBottom: "1.5rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
              <h2 className="form-section-title" style={{ margin: 0 }}>5. Partes da Lide (Opcional)</h2>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleAddParty}
                style={{ fontSize: "0.8125rem" }}
              >
                + Adicionar Parte
              </button>
            </div>

            {parties.map((p, index) => (
              <div
                key={index}
                style={{
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: "8px",
                  padding: "1rem",
                  marginBottom: "1rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "#cbd5e1" }}>
                    Parte #{index + 1}
                  </span>
                  {parties.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveParty(index)}
                      style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: "0.75rem" }}
                    >
                      Remover
                    </button>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "0.75rem", marginBottom: "0.75rem" }}>
                  <div>
                    <label className="form-label">Polo</label>
                    <select
                      className="form-input"
                      value={p.side}
                      onChange={(e) => handleUpdateParty(index, "side", e.target.value)}
                    >
                      <option value="opposing">Polo Oposto (Adverso)</option>
                      <option value="represented">Polo Representado (Co-autor/Assistido)</option>
                      <option value="third_party">Terceiro / Interveniente</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label">Papel Formal</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ex: reu, autor, reclamada"
                      value={p.proceduralRole}
                      onChange={(e) => handleUpdateParty(index, "proceduralRole", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label">Tipo de Pessoa</label>
                    <select
                      className="form-input"
                      value={p.personType}
                      onChange={(e) => handleUpdateParty(index, "personType", e.target.value)}
                    >
                      <option value="individual">Pessoa Física</option>
                      <option value="legal_entity">Pessoa Jurídica</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "0.75rem" }}>
                  <div>
                    <label className="form-label">Nome Completo / Razão Social</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Nome da parte..."
                      value={p.displayName}
                      onChange={(e) => handleUpdateParty(index, "displayName", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label">
                      {p.personType === "individual" ? "CPF" : "CNPJ"} (Opcional)
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={p.personType === "individual" ? "000.000.000-00" : "00.000.000/0000-00"}
                      value={p.document || ""}
                      onChange={(e) => handleUpdateParty(index, "document", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Botões de Ação */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem" }}>
            <Link href="/cases" className="btn btn-secondary">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Cadastrando..." : "Criar Caso / Processo"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
