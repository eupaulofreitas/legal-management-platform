import type { ClientRepositoryPort } from "../ports/client-repository.port";
import type { Client } from "@/domain/entities/client";
import { NotFoundError } from "@/domain/errors/domain-errors";

export class GetClientUseCase {
  constructor(private readonly clientRepository: ClientRepositoryPort) {}

  async execute(id: string): Promise<Client> {
    const client = await this.clientRepository.findById(id);
    if (!client) {
      throw new NotFoundError("Cliente não encontrado.");
    }
    return client;
  }
}
