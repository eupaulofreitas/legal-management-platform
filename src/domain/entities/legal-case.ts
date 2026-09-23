/**
 * Entidades e Tipos de Domínio para o Módulo de Processos e Casos Jurídicos (legal_cases).
 *
 * REGRAS DE GOVERNANÇA:
 * - Status operacional ('intake' | 'active' | 'suspended' | 'closed') é ortogonal ao arquivamento.
 * - Arquivar ou restaurar não altera o status da demanda.
 * - Valores monetários são numéricos exatos (numeric/decimal), nunca ponto flutuante.
 * - Casos suportam múltiplas partes e múltiplos clientes com exatamente um cliente principal ativo garantido.
 * - case_clients e case_parties usam soft removal histórico (sem hard delete operacional).
 * - case_parties não possui is_primary.
 * - Segredo de justiça (court_secrecy) é dissociado de classificação de acesso interna (access_classification).
 */

import type { PersonType } from "./client";

export type CaseType = "judicial" | "administrative" | "extrajudicial";

export type CaseStatus = "intake" | "active" | "suspended" | "closed";

export type CasePartySide = "represented" | "opposing" | "third_party";

export type CaseNumberingSystem = "cnj" | "administrative" | "other";

export type CaseJurisdictionLevel =
  | "first_instance"
  | "second_instance"
  | "superior"
  | "supreme"
  | "administrative"
  | "extrajudicial";

export type CaseAdministrativeSphere = "federal" | "state" | "municipal" | "other";

export type CaseAccessClassification = "standard" | "restricted";

export type CaseSource = "manual" | "import" | "publication" | "integration";

export interface CaseClient {
  id: string;
  caseId: string;
  clientId: string;
  role: "represented" | "co_client" | "interested" | string;
  isPrimary: boolean;
  notes?: string | null;
  removedAt?: Date | null;
  removedBy?: string | null;
  removalReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
  // Detalhes enriquecidos do cliente (quando agregados)
  clientName?: string | null;
  clientPersonType?: PersonType | null;
  clientDocument?: string | null;
}

export interface CaseParty {
  id: string;
  caseId: string;
  clientId?: string | null;
  side: CasePartySide;
  proceduralRole: string; // autor, reu, reclamante, executado, assistente, etc.
  personType: PersonType;
  displayName: string;
  normalizedName: string;
  documentType?: "cpf" | "cnpj" | null;
  document?: string | null;
  notes?: string | null;
  removedAt?: Date | null;
  removedBy?: string | null;
  removalReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LegalCase {
  id: string;
  caseType: CaseType;
  status: CaseStatus;
  phase?: string | null;
  legalArea: string;
  title: string;
  summary?: string | null;
  caseClass?: string | null;
  matterSubject?: string | null;

  // Identificação processual e jurisdicional/administrativa
  numberingSystem?: CaseNumberingSystem | null;
  processNumber?: string | null;
  normalizedProcessNumber?: string | null;
  authorityName?: string | null;
  authorityUnit?: string | null;
  district?: string | null;
  state?: string | null;
  city?: string | null;
  jurisdictionLevel?: CaseJurisdictionLevel | null;
  administrativeSphere?: CaseAdministrativeSphere | null;

  // Parâmetros econômicos e segurança
  caseValue?: string | null; // Armazenado como string decimal exata para evitar perda de precisão
  currency: string;
  courtSecrecy: boolean;
  accessClassification: CaseAccessClassification;
  responsibleUserId?: string | null;
  source: CaseSource;

  // Marcos temporais
  openedAt: string; // Formato YYYY-MM-DD
  filedAt?: string | null; // Formato YYYY-MM-DD
  closedAt?: string | null; // Formato YYYY-MM-DD

  // Arquivamento operacional independente
  archivedAt?: Date | null;
  archivedBy?: string | null;
  archiveReason?: string | null;

  // Controle de concorrência e auditoria
  version: number;
  createdAt: Date;
  updatedAt: Date;

  // Coleções associadas (quando carregadas)
  clients?: CaseClient[];
  parties?: CaseParty[];
}
