import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import {
  addCasePartySchema,
  patchCasePartySchema,
  removeCasePartySchema,
  restoreCasePartySchema,
} from "@/domain/validation/case-schemas";
import type { CaseParty } from "@/domain/entities/legal-case";

export class ManageCasePartiesUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async addParty(
    caseId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const validatedInput = addCasePartySchema.parse(input);
    return this.caseRepository.addParty(caseId, validatedInput, actorId, correlationId);
  }

  async patchParty(
    caseId: string,
    partyId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const validatedInput = patchCasePartySchema.parse(input);
    return this.caseRepository.patchParty(
      caseId,
      partyId,
      validatedInput,
      actorId,
      correlationId
    );
  }

  async removeParty(
    caseId: string,
    partyId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const validatedInput = removeCasePartySchema.parse(input);
    return this.caseRepository.removeParty(
      caseId,
      partyId,
      validatedInput,
      actorId,
      correlationId
    );
  }

  async restoreParty(
    caseId: string,
    partyId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const validatedInput = restoreCasePartySchema.parse(input);
    return this.caseRepository.restoreParty(
      caseId,
      partyId,
      validatedInput,
      actorId,
      correlationId
    );
  }
}
