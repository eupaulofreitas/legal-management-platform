import type { ConflictCheckRepositoryPort } from "../ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";
import {
  createConflictCheckSchema,
  type CreateConflictCheckInput,
} from "@/domain/validation/conflict-schemas";

export class CreateConflictCheckUseCase {
  constructor(
    private readonly conflictCheckRepository: ConflictCheckRepositoryPort
  ) {}

  async execute(
    rawInput: unknown,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const validatedInput: CreateConflictCheckInput =
      createConflictCheckSchema.parse(rawInput);

    return this.conflictCheckRepository.create(
      validatedInput,
      actorId,
      correlationId
    );
  }
}
