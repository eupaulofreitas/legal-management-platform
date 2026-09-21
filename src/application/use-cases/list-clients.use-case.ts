import type { ClientRepositoryPort } from "../ports/client-repository.port";
import type { Client } from "@/domain/entities/client";
import { listClientsQuerySchema, type ListClientsQuery } from "@/domain/validation/client-schemas";

export interface PaginatedClientsResult {
  items: Client[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export class ListClientsUseCase {
  constructor(private readonly clientRepository: ClientRepositoryPort) {}

  async execute(rawQuery: unknown): Promise<PaginatedClientsResult> {
    const validatedQuery: ListClientsQuery = listClientsQuerySchema.parse(rawQuery);
    const { items, total } = await this.clientRepository.list(validatedQuery);

    return {
      items,
      pagination: {
        page: validatedQuery.page,
        limit: validatedQuery.limit,
        total,
        totalPages: Math.ceil(total / validatedQuery.limit) || 1,
      },
    };
  }
}
