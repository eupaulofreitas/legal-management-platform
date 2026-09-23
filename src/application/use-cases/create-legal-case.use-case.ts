import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import { createCaseSchema } from "@/domain/validation/case-schemas";
import type { LegalCase } from "@/domain/entities/legal-case";

export class CreateLegalCaseUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async execute(
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const validatedInput = createCaseSchema.parse(input);
    return this.caseRepository.create(validatedInput, actorId, correlationId);
  }
}
