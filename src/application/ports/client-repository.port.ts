import type { Client } from "@/domain/entities/client";
import type { CreateClientInput, PatchClientInput, ListClientsQuery } from "@/domain/validation/client-schemas";

export interface ListClientsResult {
  items: Client[];
  total: number;
}

export interface ClientRepositoryPort {
  create(input: CreateClientInput, actorId: string, correlationId: string): Promise<Client>;
  findById(id: string): Promise<Client | null>;
  findByCpf(cpf: string): Promise<Client | null>;
  findByCnpj(cnpj: string): Promise<Client | null>;
  list(query: ListClientsQuery): Promise<ListClientsResult>;
  patch(id: string, input: PatchClientInput, actorId: string, correlationId: string): Promise<Client>;
  archive(id: string, reason: string | undefined, actorId: string, correlationId: string): Promise<Client>;
  restore(id: string, actorId: string, correlationId: string): Promise<Client>;
}
