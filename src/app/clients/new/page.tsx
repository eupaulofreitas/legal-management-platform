"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/app-header";

interface ContactFormItem {
  id?: string;
  type: "email" | "phone" | "mobile";
  value: string;
  label: string;
  isPrimary: boolean;
}

interface AddressFormItem {
  id?: string;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  country: string;
  type: "residential" | "commercial" | "billing" | "other";
  isPrimary: boolean;
}

export default function NewClientPage() {
  const router = useRouter();

  // Tipo de pessoa: PF ou PJ
  const [personType, setPersonType] = useState<"individual" | "legal_entity">("individual");
  const [status, setStatus] = useState<"prospect" | "active" | "former">("active");

  // Campos PF
  const [name, setName] = useState("");
  const [cpf, setCpf] = useState("");
  const [birthDate, setBirthDate] = useState("");

  // Campos PJ
  const [companyName, setCompanyName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [cnpj, setCnpj] = useState("");

  // Geral
  const [notes, setNotes] = useState("");

  // Coleções dinâmicas
  const [contacts, setContacts] = useState<ContactFormItem[]>([
    { type: "email", value: "", label: "Principal", isPrimary: true },
  ]);

  const [addresses, setAddresses] = useState<AddressFormItem[]>([
    {
      postalCode: "",
      street: "",
      number: "",
      complement: "",
      neighborhood: "",
      city: "",
      state: "SP",
      country: "BR",
      type: "commercial",
      isPrimary: true,
    },
  ]);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddContact = () => {
    setContacts([
      ...contacts,
      { type: "phone", value: "", label: "", isPrimary: false },
    ]);
  };

  const handleRemoveContact = (index: number) => {
    setContacts(contacts.filter((_, i) => i !== index));
  };

  const handleContactChange = <K extends keyof ContactFormItem>(
    index: number,
    field: K,
    value: ContactFormItem[K]
  ) => {
    const updated = [...contacts];
    const currentItem = updated[index];
    if (!currentItem) return;

    // Se marcar como principal, desmarca outros contatos DO MESMO TIPO (Ajuste Obrigatório 2)
    if (field === "isPrimary" && value === true) {
      const targetType = currentItem.type;
      for (const item of updated) {
        if (item.type === targetType) {
          item.isPrimary = false;
        }
      }
    }

    updated[index] = { ...currentItem, [field]: value };
    setContacts(updated);
  };

  const handleAddAddress = () => {
    setAddresses([
      ...addresses,
      {
        postalCode: "",
        street: "",
        number: "",
        complement: "",
        neighborhood: "",
        city: "",
        state: "SP",
        country: "Brasil",
        type: "commercial",
        isPrimary: false,
      },
    ]);
  };

  const handleRemoveAddress = (index: number) => {
    setAddresses(addresses.filter((_, i) => i !== index));
  };

  const handleAddressChange = <K extends keyof AddressFormItem>(
    index: number,
    field: K,
    value: AddressFormItem[K]
  ) => {
    const updated = [...addresses];
    const currentItem = updated[index];
    if (!currentItem) return;

    // Se marcar como principal, desmarca TODOS os outros endereços (Ajuste Obrigatório 3)
    if (field === "isPrimary" && value === true) {
      for (const item of updated) {
        item.isPrimary = false;
      }
    }

    updated[index] = { ...currentItem, [field]: value };
    setAddresses(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Validações básicas de UI
    if (personType === "individual" && !name.trim()) {
      setValidationError("O nome completo é obrigatório para Pessoa Física.");
      return;
    }
    if (personType === "legal_entity" && !companyName.trim()) {
      setValidationError("A Razão Social é obrigatória para Pessoa Jurídica.");
      return;
    }

    setIsSubmitting(true);

    // Simulação informativa para quando Firebase Auth do browser ainda não está plugado
    setTimeout(() => {
      setIsSubmitting(false);
      alert(
        "Formulário validado com sucesso segundo as regras corporativas!\n\nNota: Como a autenticação Firebase via browser ainda aguarda configuração de credenciais no cliente web, a requisição de escrita para a API requer um token JWT ativo."
      );
      router.push("/clients");
    }, 600);
  };

  return (
    <div className="app-container">
      <AppHeader />

      <main className="main-content" style={{ maxWidth: "900px" }}>
        <div className="page-head">
          <div>
            <h1 className="page-title">Novo Cliente</h1>
            <p className="page-subtitle">
              Preencha os dados do cliente conforme a classificação jurídica (PF ou PJ)
            </p>
          </div>
          <div>
            <Link href="/clients" className="btn btn-secondary">
              Voltar para Lista
            </Link>
          </div>
        </div>

        {validationError && (
          <div className="notice-banner" style={{ borderColor: "#ef4444", background: "rgba(239, 68, 68, 0.1)", color: "#fca5a5" }}>
            <span>⚠️</span>
            <span>{validationError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Seção 1: Classificação e Status */}
          <div className="form-card">
            <h2 className="form-section-title">1. Classificação Jurídica e Relação</h2>

            <div className="form-grid-2">
              <div>
                <label className="form-label" htmlFor="select-person-type">
                  Tipo de Pessoa *
                </label>
                <select
                  id="select-person-type"
                  className="select-field"
                  value={personType}
                  onChange={(e) => setPersonType(e.target.value as "individual" | "legal_entity")}
                >
                  <option value="individual">Pessoa Física (PF)</option>
                  <option value="legal_entity">Pessoa Jurídica (PJ)</option>
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="select-client-status">
                  Relação com o Escritório (Status) *
                </label>
                <select
                  id="select-client-status"
                  className="select-field"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "prospect" | "active" | "former")}
                >
                  <option value="active">Ativo (Contrato em vigor)</option>
                  <option value="prospect">Prospect (Potencial cliente)</option>
                  <option value="former">Ex-cliente (Relação encerrada)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Seção 2: Identificação PF ou PJ */}
          <div className="form-card">
            <h2 className="form-section-title">
              {personType === "individual" ? "2. Dados da Pessoa Física" : "2. Dados da Pessoa Jurídica"}
            </h2>

            {personType === "individual" ? (
              <>
                <div className="form-grid-2">
                  <div>
                    <label className="form-label" htmlFor="input-pf-name">
                      Nome Completo *
                    </label>
                    <input
                      id="input-pf-name"
                      type="text"
                      className="input-field"
                      placeholder="Ex: Maria de Lourdes Silva"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label" htmlFor="input-pf-cpf">
                      CPF (apenas dígitos ou com máscara)
                    </label>
                    <input
                      id="input-pf-cpf"
                      type="text"
                      className="input-field"
                      placeholder="000.000.000-00"
                      value={cpf}
                      onChange={(e) => setCpf(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="form-label" htmlFor="input-pf-birth">
                      Data de Nascimento
                    </label>
                    <input
                      id="input-pf-birth"
                      type="date"
                      className="input-field"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="form-grid-2">
                  <div>
                    <label className="form-label" htmlFor="input-pj-company">
                      Razão Social *
                    </label>
                    <input
                      id="input-pj-company"
                      type="text"
                      className="input-field"
                      placeholder="Ex: Alpha Engenharia e Construções S.A."
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label" htmlFor="input-pj-trade">
                      Nome Fantasia
                    </label>
                    <input
                      id="input-pj-trade"
                      type="text"
                      className="input-field"
                      placeholder="Ex: Alpha Engenharia"
                      value={tradeName}
                      onChange={(e) => setTradeName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div>
                    <label className="form-label" htmlFor="input-pj-cnpj">
                      CNPJ (apenas dígitos ou com máscara)
                    </label>
                    <input
                      id="input-pj-cnpj"
                      type="text"
                      className="input-field"
                      placeholder="00.000.000/0001-00"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Seção 3: Contatos */}
          <div className="form-card">
            <div className="form-section-title">
              <span>3. Contatos</span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem" }}
                onClick={handleAddContact}
              >
                + Adicionar Contato
              </button>
            </div>

            {contacts.map((contact, index) => (
              <div key={index} className="item-repeater">
                <div className="form-grid-3">
                  <div>
                    <label className="form-label">Tipo</label>
                    <select
                      className="select-field"
                      value={contact.type}
                      onChange={(e) =>
                        handleContactChange(
                          index,
                          "type",
                          e.target.value as ContactFormItem["type"]
                        )
                      }
                    >
                      <option value="email">E-mail</option>
                      <option value="phone">Telefone Fixo</option>
                      <option value="mobile">Celular</option>
                    </select>
                  </div>

                  <div>
                    <label className="form-label">Valor do Contato</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="contato@exemplo.com ou (11) 99999-9999"
                      value={contact.value}
                      onChange={(e) => handleContactChange(index, "value", e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">Rótulo / Identificação</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Ex: Comercial, Diretor Financeiro"
                      value={contact.label}
                      onChange={(e) => handleContactChange(index, "label", e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={contact.isPrimary}
                      onChange={(e) => handleContactChange(index, "isPrimary", e.target.checked)}
                    />
                    Contato principal deste tipo
                  </label>

                  {contacts.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem" }}
                      onClick={() => handleRemoveContact(index)}
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Seção 4: Endereços */}
          <div className="form-card">
            <div className="form-section-title">
              <span>4. Endereços</span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem" }}
                onClick={handleAddAddress}
              >
                + Adicionar Endereço
              </button>
            </div>

            {addresses.map((address, index) => (
              <div key={index} className="item-repeater">
                <div className="form-grid-3">
                  <div>
                    <label className="form-label">{address.country === "BR" ? "CEP *" : "Código Postal (Opcional)"}</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder={address.country === "BR" ? "00000-000" : "Código postal"}
                      value={address.postalCode}
                      onChange={(e) => handleAddressChange(index, "postalCode", e.target.value)}
                      required={address.country === "BR"}
                    />
                  </div>

                  <div>
                    <label className="form-label">Logradouro (Rua, Av.)</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Av. Paulista"
                      value={address.street}
                      onChange={(e) => handleAddressChange(index, "street", e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">Número</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="1000"
                      value={address.number}
                      onChange={(e) => handleAddressChange(index, "number", e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-grid-3">
                  <div>
                    <label className="form-label">Complemento</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Conjunto 42"
                      value={address.complement}
                      onChange={(e) => handleAddressChange(index, "complement", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label">Bairro</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Bela Vista"
                      value={address.neighborhood}
                      onChange={(e) => handleAddressChange(index, "neighborhood", e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">Cidade</label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="São Paulo"
                      value={address.city}
                      onChange={(e) => handleAddressChange(index, "city", e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-grid-3">
                  <div>
                    <label className="form-label">
                      {address.country === "BR" ? "UF *" : "Estado/Província (Opcional)"}
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      maxLength={address.country === "BR" ? 2 : 50}
                      placeholder={address.country === "BR" ? "SP" : "Ex: Califórnia"}
                      value={address.state}
                      onChange={(e) =>
                        handleAddressChange(
                          index,
                          "state",
                          address.country === "BR" ? e.target.value.toUpperCase() : e.target.value
                        )
                      }
                      required={address.country === "BR"}
                    />
                  </div>

                  <div>
                    <label className="form-label">País</label>
                    <input
                      type="text"
                      className="input-field"
                      value={address.country}
                      onChange={(e) => handleAddressChange(index, "country", e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">Tipo de Endereço</label>
                    <select
                      className="select-field"
                      value={address.type}
                      onChange={(e) =>
                        handleAddressChange(
                          index,
                          "type",
                          e.target.value as AddressFormItem["type"]
                        )
                      }
                    >
                      <option value="commercial">Comercial</option>
                      <option value="residential">Residencial</option>
                      <option value="billing">Cobrança</option>
                      <option value="other">Outro</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.5rem" }}>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={address.isPrimary}
                      onChange={(e) => handleAddressChange(index, "isPrimary", e.target.checked)}
                    />
                    Endereço principal do cliente (máximo 1 por cliente)
                  </label>

                  {addresses.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ fontSize: "0.75rem", padding: "0.25rem 0.5rem" }}
                      onClick={() => handleRemoveAddress(index)}
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Seção 5: Observações */}
          <div className="form-card">
            <h2 className="form-section-title">5. Observações Jurídicas</h2>
            <textarea
              className="textarea-field"
              rows={4}
              placeholder="Histórico relevante, preferências de atendimento ou anotações internas do escritório..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem" }}>
            <Link href="/clients" className="btn btn-secondary">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting} id="btn-save-client">
              {isSubmitting ? "Salvando..." : "Salvar Cadastro de Cliente"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
