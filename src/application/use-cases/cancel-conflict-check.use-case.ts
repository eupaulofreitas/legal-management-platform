import type { ConflictCheckRepositoryPort } from "../ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";
import {
  cancelConflictCheckSchema,
  type CancelConflictCheckInput,
} from "@/domain/validation/conflict-schemas";

export class CancelConflictCheckUseCase {
  constructor(
    private readonly conflictCheckRepository: ConflictCheckRepositoryPort
  ) {}

  async execute(
    id: string,
    rawInput: unknown,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const validatedInput: CancelConflictCheckInput =
      cancelConflictCheckSchema.parse(rawInput);

    return this.conflictCheckRepository.cancel(
      id,
      validatedInput.reason,
      actorId,
      correlationId
    );
  }
}
