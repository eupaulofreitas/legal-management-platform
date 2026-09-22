import type { ConflictCheckRepositoryPort } from "../ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";

export class ExecuteConflictCheckUseCase {
  constructor(
    private readonly conflictCheckRepository: ConflictCheckRepositoryPort
  ) {}

  async execute(
    id: string,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    return this.conflictCheckRepository.executeCheck(id, actorId, correlationId);
  }
}
