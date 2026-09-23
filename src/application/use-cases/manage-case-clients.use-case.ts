import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import {
  addCaseClientSchema,
  patchCaseClientSchema,
  removeCaseClientSchema,
  restoreCaseClientSchema,
} from "@/domain/validation/case-schemas";
import type { CaseClient } from "@/domain/entities/legal-case";

export class ManageCaseClientsUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async addClient(
    caseId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const validatedInput = addCaseClientSchema.parse(input);
    return this.caseRepository.addClient(caseId, validatedInput, actorId, correlationId);
  }

  async patchClient(
    caseId: string,
    relationId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const validatedInput = patchCaseClientSchema.parse(input);
    return this.caseRepository.patchClient(
      caseId,
      relationId,
      validatedInput,
      actorId,
      correlationId
    );
  }

  async removeClient(
    caseId: string,
    relationId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const validatedInput = removeCaseClientSchema.parse(input);
    return this.caseRepository.removeClient(
      caseId,
      relationId,
      validatedInput,
      actorId,
      correlationId
    );
  }

  async restoreClient(
    caseId: string,
    relationId: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const validatedInput = restoreCaseClientSchema.parse(input);
    return this.caseRepository.restoreClient(
      caseId,
      relationId,
      validatedInput,
      actorId,
      correlationId
    );
  }
}
