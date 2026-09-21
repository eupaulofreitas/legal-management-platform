import type { ClientRepositoryPort } from "../ports/client-repository.port";
import type { Client } from "@/domain/entities/client";
import { createClientSchema, type CreateClientInput } from "@/domain/validation/client-schemas";
import { ConflictError } from "@/domain/errors/domain-errors";

export class CreateClientUseCase {
  constructor(private readonly clientRepository: ClientRepositoryPort) {}

  async execute(
    rawInput: unknown,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const validatedInput: CreateClientInput = createClientSchema.parse(rawInput);

    // Verificação antecipada de unicidade de documento para melhor UX
    if (validatedInput.cpf) {
      const existing = await this.clientRepository.findByCpf(validatedInput.cpf);
      if (existing) {
        throw new ConflictError("CPF já cadastrado na plataforma.");
      }
    }

    if (validatedInput.cnpj) {
      const existing = await this.clientRepository.findByCnpj(validatedInput.cnpj);
      if (existing) {
        throw new ConflictError("CNPJ já cadastrado na plataforma.");
      }
    }

    return this.clientRepository.create(validatedInput, actorId, correlationId);
  }
}
