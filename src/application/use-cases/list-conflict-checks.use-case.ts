import type {
  ConflictCheckRepositoryPort,
  ListConflictChecksResult,
} from "../ports/conflict-check-repository.port";
import {
  listConflictChecksQuerySchema,
  type ListConflictChecksQuery,
} from "@/domain/validation/conflict-schemas";

export class ListConflictChecksUseCase {
  constructor(
    private readonly conflictCheckRepository: ConflictCheckRepositoryPort
  ) {}

  async execute(rawQuery: unknown): Promise<ListConflictChecksResult> {
    const validatedQuery: ListConflictChecksQuery =
      listConflictChecksQuerySchema.parse(rawQuery);

    return this.conflictCheckRepository.list(validatedQuery);
  }
}
