import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import { restoreCaseSchema } from "@/domain/validation/case-schemas";
import type { LegalCase } from "@/domain/entities/legal-case";

export class RestoreLegalCaseUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async execute(
    id: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const validatedInput = restoreCaseSchema.parse(input ?? {});
    return this.caseRepository.restore(
      id,
      validatedInput.version,
      actorId,
      correlationId
    );
  }
}
