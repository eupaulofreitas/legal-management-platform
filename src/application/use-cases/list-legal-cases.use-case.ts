import type {
  LegalCaseRepositoryPort,
  ListCasesResult,
} from "../ports/legal-case-repository.port";
import { listCasesQuerySchema } from "@/domain/validation/case-schemas";

export class ListLegalCasesUseCase {
  constructor(private readonly caseRepository: LegalCaseRepositoryPort) {}

  async execute(query: unknown): Promise<ListCasesResult> {
    const validatedQuery = listCasesQuerySchema.parse(query);
    return this.caseRepository.list(validatedQuery);
  }
}
