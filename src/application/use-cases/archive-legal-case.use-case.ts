import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import { archiveCaseSchema } from "@/domain/validation/case-schemas";
import type { LegalCase } from "@/domain/entities/legal-case";

export class ArchiveLegalCaseUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async execute(
    id: string,
    input: unknown,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const validatedInput = archiveCaseSchema.parse(input);
    return this.caseRepository.archive(
      id,
      validatedInput.reason,
      validatedInput.version,
      actorId,
      correlationId
    );
  }
}
