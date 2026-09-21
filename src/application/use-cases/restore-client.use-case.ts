import type { ClientRepositoryPort } from "../ports/client-repository.port";
import type { Client } from "@/domain/entities/client";

export class RestoreClientUseCase {
  constructor(private readonly clientRepository: ClientRepositoryPort) {}

  async execute(
    id: string,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    return this.clientRepository.restore(id, actorId, correlationId);
  }
}
