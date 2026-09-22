/**
 * Entidades e Tipos de Domínio para o Módulo de Verificação de Conflito de Interesses.
 * Regras de governança estritas, workflow funcional separado da execução técnica e neutralidade terminológica.
 */

export type ConflictCheckStatus =
  | "draft"
  | "executing"
  | "pending_review"
  | "reviewed"
  | "cancelled";

export type ConflictSubjectRole =
  | "prospective_client"
  | "opposing_party"
  | "related_party"
  | "other";

export type ConflictRunStatus = "running" | "completed" | "failed";

export type ConflictConclusion =
  | "cleared"
  | "conflict_confirmed"
  | "cleared_with_reservations";

export type ConflictMatchType =
  | "DOCUMENT_EXACT"
  | "NAME_EXACT"
  | "CONTACT_EMAIL_EXACT"
  | "CONTACT_PHONE_EXACT";

export type ConflictSignalStrength = "strong" | "medium" | "weak";

export type ConflictMatchedEntityType = "client" | "client_contact";

/**
 * Snapshot de evidência histórica conforme princípio de PII Mínima e Necessária (LGPD).
 * Contém apenas identificadores operacionais e dados mascarados indispensáveis para verificação.
 */
export interface ConflictEntitySnapshot {
  displayName: string;
  personType: "individual" | "legal_entity";
  clientStatus: string;
  isArchived: boolean;
  documentMasked?: string | null;
  contactMasked?: string | null;
  matchedField: string;
}

export interface ConflictCheckSubject {
  id: string;
  conflictCheckId: string;
  role: ConflictSubjectRole;
  personType: "individual" | "legal_entity";
  name: string;
  normalizedName: string;
  document: string | null;
  documentType: "cpf" | "cnpj" | null;
  email: string | null;
  normalizedEmail: string | null;
  phone: string | null;
  normalizedPhone: string | null;
  clientId: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface ConflictCheckMatch {
  id: string;
  conflictCheckId: string;
  runId: string;
  subjectId: string;
  matchedEntityType: ConflictMatchedEntityType;
  matchedEntityId: string;
  clientId: string | null;
  matchType: ConflictMatchType;
  signalStrength: ConflictSignalStrength;
  matchedField: string;
  entitySnapshot: ConflictEntitySnapshot;
  createdAt: Date;
}

export interface ConflictCheckRun {
  id: string;
  conflictCheckId: string;
  runNumber: number;
  status: ConflictRunStatus;
  executedBy: string;
  matchCount: number;
  hasStrongMatch: boolean;
  errorMessage: string | null;
  executionDurationMs: number | null;
  startedAt: Date;
  completedAt: Date | null;
  conclusion: ConflictConclusion | null;
  conclusionNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  matches?: ConflictCheckMatch[];
}

export interface ConflictCheck {
  id: string;
  matterDescription: string;
  status: ConflictCheckStatus;
  requestedBy: string;
  cancelledBy: string | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  subjects?: ConflictCheckSubject[];
  runs?: ConflictCheckRun[];
}
