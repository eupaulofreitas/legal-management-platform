import type { ClientRepositoryPort } from "../ports/client-repository.port";
import type { Client } from "@/domain/entities/client";
import { patchClientSchema, type PatchClientInput } from "@/domain/validation/client-schemas";
import { ConflictError } from "@/domain/errors/domain-errors";

export class PatchClientUseCase {
  constructor(private readonly clientRepository: ClientRepositoryPort) {}

  async execute(
    id: string,
    rawInput: unknown,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const validatedInput: PatchClientInput = patchClientSchema.parse(rawInput);

    // Se CPF foi alterado, verifica se não pertence a outro cliente
    if (validatedInput.cpf) {
      const existing = await this.clientRepository.findByCpf(validatedInput.cpf);
      if (existing && existing.id !== id) {
        throw new ConflictError("CPF já cadastrado em outro cliente.");
      }
    }

    // Se CNPJ foi alterado, verifica se não pertence a outro cliente
    if (validatedInput.cnpj) {
      const existing = await this.clientRepository.findByCnpj(validatedInput.cnpj);
      if (existing && existing.id !== id) {
        throw new ConflictError("CNPJ já cadastrado em outro cliente.");
      }
    }

    return this.clientRepository.patch(id, validatedInput, actorId, correlationId);
  }
}
