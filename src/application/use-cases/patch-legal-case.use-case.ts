import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import { patchCaseSchema } from "@/domain/validation/case-schemas";
import type { LegalCase } from "@/domain/entities/legal-case";

export class PatchLegalCaseUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async execute(
    id: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const validatedInput = patchCaseSchema.parse(input);
    return this.caseRepository.patch(id, validatedInput, actorId, correlationId);
  }
}
