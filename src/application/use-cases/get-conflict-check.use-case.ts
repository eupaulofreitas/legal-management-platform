import type { ConflictCheckRepositoryPort } from "../ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";
import { NotFoundError } from "@/domain/errors/domain-errors";

export class GetConflictCheckUseCase {
  constructor(
    private readonly conflictCheckRepository: ConflictCheckRepositoryPort
  ) {}

  async execute(id: string): Promise<ConflictCheck> {
    const check = await this.conflictCheckRepository.findById(id);

    if (!check) {
      throw new NotFoundError("Verificação de conflito não encontrada.");
    }

    return check;
  }
}
