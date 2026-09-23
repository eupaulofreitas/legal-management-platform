import type { LegalCase, CaseClient, CaseParty } from "@/domain/entities/legal-case";
import type {
  CreateCaseInput,
  PatchCaseInput,
  AddCaseClientInput,
  PatchCaseClientInput,
  RemoveCaseClientInput,
  RestoreCaseClientInput,
  AddCasePartyInput,
  PatchCasePartyInput,
  RemoveCasePartyInput,
  RestoreCasePartyInput,
  ListCasesQuery,
} from "@/domain/validation/case-schemas";

export interface ListCasesResult {
  items: LegalCase[];
  total: number;
}

export interface LegalCaseRepositoryPort {
  create(
    input: CreateCaseInput,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase>;

  findById(id: string): Promise<LegalCase | null>;

  list(query: ListCasesQuery): Promise<ListCasesResult>;

  patch(
    id: string,
    input: PatchCaseInput,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase>;

  archive(
    id: string,
    reason: string,
    version: number,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase>;

  restore(
    id: string,
    version: number,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase>;

  addClient(
    caseId: string,
    input: AddCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient>;

  patchClient(
    caseId: string,
    relationId: string,
    input: PatchCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient>;

  removeClient(
    caseId: string,
    relationId: string,
    input: RemoveCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient>;

  restoreClient(
    caseId: string,
    relationId: string,
    input: RestoreCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient>;

  addParty(
    caseId: string,
    input: AddCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty>;

  patchParty(
    caseId: string,
    partyId: string,
    input: PatchCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty>;

  removeParty(
    caseId: string,
    partyId: string,
    input: RemoveCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty>;

  restoreParty(
    caseId: string,
    partyId: string,
    input: RestoreCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty>;
}
