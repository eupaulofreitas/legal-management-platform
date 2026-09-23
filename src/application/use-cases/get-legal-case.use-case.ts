import type { LegalCaseRepositoryPort } from "../ports/legal-case-repository.port";
import { NotFoundError } from "@/domain/errors/domain-errors";
import type { LegalCase } from "@/domain/entities/legal-case";

export class GetLegalCaseUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async execute(id: string): Promise<LegalCase> {
    const legalCase = await this.caseRepository.findById(id);
    if (!legalCase) {
      throw new NotFoundError(`Processo/Caso com ID ${id} não foi encontrado.`);
    }
    return legalCase;
  }
}
