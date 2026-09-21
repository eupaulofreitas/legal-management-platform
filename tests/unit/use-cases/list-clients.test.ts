import { describe, it, expect, vi } from "vitest";
import { ListClientsUseCase } from "@/application/use-cases/list-clients.use-case";
import type { ClientRepositoryPort } from "@/application/ports/client-repository.port";

describe("ListClientsUseCase", () => {
  const mockRepo: ClientRepositoryPort = {
    create: vi.fn(),
    findById: vi.fn(),
    findByCpf: vi.fn(),
    findByCnpj: vi.fn(),
    list: vi.fn(),
    patch: vi.fn(),
    archive: vi.fn(),
    restore: vi.fn(),
  };

  const useCase = new ListClientsUseCase(mockRepo);

  it("should parse default pagination and filter parameters", async () => {
    vi.mocked(mockRepo.list).mockResolvedValueOnce({
      items: [],
      total: 0,
    });

    const result = await useCase.execute({});

    expect(result).toEqual({
      items: [],
      pagination: {
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 1,
      },
    });
    expect(mockRepo.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      includeArchived: false,
    });
  });

  it("should handle custom query parameters and string boolean conversion", async () => {
    vi.mocked(mockRepo.list).mockResolvedValueOnce({
      items: [],
      total: 0,
    });

    await useCase.execute({
      page: "2",
      limit: "10",
      status: "active",
      type: "individual",
      q: "Maria",
      includeArchived: "true",
    });

    expect(mockRepo.list).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      status: "active",
      type: "individual",
      q: "Maria",
      includeArchived: true,
    });
  });
});
