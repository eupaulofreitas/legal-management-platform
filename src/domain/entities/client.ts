/**
 * Entidades e tipos fundamentais do domínio de Clientes e Auditoria.
 *
 * NOTA ARQUITETURAL IMPORTANTE SOBRE STATUS E ARQUIVAMENTO:
 * - `status` ('prospect' | 'active' | 'former') representa a relação jurídica e comercial
 *   do cliente com o escritório (essencial para análise de conflito de interesses).
 * - `archivedAt` representa arquivamento estritamente operacional/visibilidade em listagens.
 * - Arquivar ou restaurar um cliente NÃO altera seu `status`.
 * - Um cliente 'former' pode estar arquivado ou não; um cliente 'active' pode ser
 *   arquivado operacionalmente sem perder seu status de contrato ativo.
 */

export type PersonType = "individual" | "legal_entity";

export type ClientStatus = "prospect" | "active" | "former";

export type ContactType = "email" | "phone" | "mobile";

export type AddressType = "residential" | "commercial" | "billing" | "correspondence";

export interface ClientContact {
  id: string;
  clientId: string;
  type: ContactType;
  value: string;
  label?: string | null;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ClientAddress {
  id: string;
  clientId: string;
  postalCode?: string | null;
  street: string;
  number: string;
  complement?: string | null;
  neighborhood: string;
  city: string;
  state?: string | null;
  country: string;
  type: AddressType;
  isPrimary: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Client {
  id: string;
  personType: PersonType;
  status: ClientStatus;
  
  // Campos de Pessoa Física (obrigatório/exclusivo para individual)
  name?: string | null;
  cpf?: string | null;
  birthDate?: string | null; // Formato YYYY-MM-DD
  
  // Campos de Pessoa Jurídica (obrigatório/exclusivo para legal_entity)
  companyName?: string | null;
  tradeName?: string | null;
  cnpj?: string | null;
  
  // Campos gerais
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
  
  // Arquivamento operacional independente
  archivedAt?: Date | null;
  archivedBy?: string | null;
  archiveReason?: string | null;
  
  // Relações agregadas
  contacts?: ClientContact[];
  addresses?: ClientAddress[];
}

export interface AuditEvent {
  id: string;
  actorId: string; // Firebase UID do operador autenticado
  action: "client.created" | "client.updated" | "client.archived" | "client.restored" | string;
  entityType: "client" | string;
  entityId: string;
  correlationId: string;
  affectedFields: string[]; // Lista de nomes de campos modificados (sem valores PII)
  metadata: Record<string, unknown>; // Metadados técnicos permitidos por allowlist
  createdAt: Date;
}
