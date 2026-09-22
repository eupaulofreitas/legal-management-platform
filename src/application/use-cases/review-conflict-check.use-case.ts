import type { ConflictCheckRepositoryPort } from "../ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";
import {
  reviewConflictCheckSchema,
  type ReviewConflictCheckInput,
} from "@/domain/validation/conflict-schemas";

export class ReviewConflictCheckUseCase {
  constructor(
    private readonly conflictCheckRepository: ConflictCheckRepositoryPort
  ) {}

  async execute(
    id: string,
    rawInput: unknown,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const validatedInput: ReviewConflictCheckInput =
      reviewConflictCheckSchema.parse(rawInput);

    return this.conflictCheckRepository.reviewRun(
      id,
      validatedInput,
      actorId,
      correlationId
    );
  }
}
