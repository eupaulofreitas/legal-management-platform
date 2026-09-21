"use client";

import { use, useState } from "react";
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

export default function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [status, setStatus] = useState<"prospect" | "active" | "former">("active");
  const [name, setName] = useState("Carlos Eduardo da Silva");
  const [cpf, setCpf] = useState("52998224725");
  const [birthDate, setBirthDate] = useState("1985-04-15");
  const [notes, setNotes] = useState(
    "Cliente com demanda cível contenciosa. Preferência de contato por e-mail e mensagens em horário comercial."
  );

  const [contacts, setContacts] = useState<ContactFormItem[]>([
    {
      id: "contact-1",
      type: "email",
      value: "carlos.silva@exemplo.com",
      label: "Pessoal",
      isPrimary: true,
    },
    {
      id: "contact-2",
      type: "mobile",
      value: "(11) 98765-4321",
      label: "Celular Direto",
      isPrimary: true,
    },
  ]);

  const [addresses, setAddresses] = useState<AddressFormItem[]>([
    {
      id: "addr-1",
      postalCode: "01310-100",
      street: "Av. Paulista",
      number: "1000",
      complement: "Apto 42",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "SP",
      country: "BR",
      type: "residential",
      isPrimary: true,
    },
  ]);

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

    if (field === "isPrimary" && value === true) {
      for (const item of updated) {
        item.isPrimary = false;
      }
    }

    updated[index] = { ...currentItem, [field]: value };
    setAddresses(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);
      alert(
        "Alterações salvas com sucesso seguindo a semântica PATCH /api/clients/[id]!\n\nNota: Em ambiente com autenticação Firebase ativa, um token de sessão válido é enviado no cabeçalho Authorization."
      );
      router.push(`/clients/${id}`);
    }, 600);
  };

  return (
    <div className="app-container">
      <AppHeader />

      <main className="main-content" style={{ maxWidth: "900px" }}>
        <div className="page-head">
          <div>
            <h1 className="page-title">Editar Cliente</h1>
            <p className="page-subtitle">
              Atualização cadastral e sincronização atômica de coleções vinculadas (ID: {id})
            </p>
          </div>
          <div>
            <Link href={`/clients/${id}`} className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Seção 1: Status e Identificação */}
          <div className="form-card">
            <h2 className="form-section-title">1. Dados do Cliente</h2>

            <div className="form-grid-2">
              <div>
                <label className="form-label" htmlFor="edit-status">
                  Relação com o Escritório (Status) *
                </label>
                <select
                  id="edit-status"
                  className="select-field"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "prospect" | "active" | "former")}
                >
                  <option value="active">Ativo</option>
                  <option value="prospect">Prospect</option>
                  <option value="former">Ex-cliente</option>
                </select>
              </div>

              <div>
                <label className="form-label" htmlFor="edit-name">
                  Nome Completo *
                </label>
                <input
                  id="edit-name"
                  type="text"
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div>
                <label className="form-label" htmlFor="edit-cpf">
                  CPF
                </label>
                <input
                  id="edit-cpf"
                  type="text"
                  className="input-field"
                  value={cpf}
                  onChange={(e) => setCpf(e.target.value)}
                />
              </div>

              <div>
                <label className="form-label" htmlFor="edit-birth">
                  Data de Nascimento
                </label>
                <input
                  id="edit-birth"
                  type="date"
                  className="input-field"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Seção 2: Contatos */}
          <div className="form-card">
            <div className="form-section-title">
              <span>2. Contatos (Sincronização Atômica)</span>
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
                    <label className="form-label">Valor</label>
                    <input
                      type="text"
                      className="input-field"
                      value={contact.value}
                      onChange={(e) => handleContactChange(index, "value", e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="form-label">Rótulo</label>
                    <input
                      type="text"
                      className="input-field"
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

          {/* Seção 3: Endereços */}
          <div className="form-card">
            <div className="form-section-title">
              <span>3. Endereços (Sincronização Atômica)</span>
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
                    <label className="form-label">Logradouro</label>
                    <input
                      type="text"
                      className="input-field"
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
                      value={address.complement}
                      onChange={(e) => handleAddressChange(index, "complement", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="form-label">Bairro</label>
                    <input
                      type="text"
                      className="input-field"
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
                    <label className="form-label">Tipo</label>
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

          {/* Seção 4: Observações */}
          <div className="form-card">
            <h2 className="form-section-title">4. Observações Jurídicas</h2>
            <textarea
              className="textarea-field"
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "1rem" }}>
            <Link href={`/clients/${id}`} className="btn btn-secondary">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
