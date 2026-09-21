import type { ClientRepositoryPort } from "../ports/client-repository.port";
import type { Client } from "@/domain/entities/client";
import { archiveClientSchema } from "@/domain/validation/client-schemas";

export class ArchiveClientUseCase {
  constructor(private readonly clientRepository: ClientRepositoryPort) {}

  async execute(
    id: string,
    rawInput: unknown,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const validated = archiveClientSchema.parse(rawInput ?? {});
    return this.clientRepository.archive(id, validated.reason, actorId, correlationId);
  }
}
