import { describe, it, expect, vi } from "vitest";
import { CreateClientUseCase } from "@/application/use-cases/create-client.use-case";
import type { ClientRepositoryPort } from "@/application/ports/client-repository.port";
import { ConflictError } from "@/domain/errors/domain-errors";

describe("CreateClientUseCase", () => {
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

  const useCase = new CreateClientUseCase(mockRepo);

  it("should create an individual client with valid CPF successfully", async () => {
    vi.mocked(mockRepo.findByCpf).mockResolvedValueOnce(null);
    vi.mocked(mockRepo.create).mockResolvedValueOnce({
      id: "client-1",
      personType: "individual",
      status: "active",
      name: "Maria Silva",
      cpf: "52998224725",
      createdAt: new Date(),
      updatedAt: new Date(),
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    const result = await useCase.execute(
      {
        personType: "individual",
        status: "active",
        name: "Maria Silva",
        cpf: "52998224725",
      },
      "firebase-uid-123",
      "corr-1"
    );

    expect(result.id).toBe("client-1");
    expect(mockRepo.findByCpf).toHaveBeenCalledWith("52998224725");
    expect(mockRepo.create).toHaveBeenCalled();
  });

  it("should throw ConflictError if CPF already exists in database", async () => {
    vi.mocked(mockRepo.findByCpf).mockResolvedValueOnce({
      id: "client-existing",
      personType: "individual",
      status: "active",
      name: "Existing Client",
      cpf: "52998224725",
      createdAt: new Date(),
      updatedAt: new Date(),
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    await expect(
      useCase.execute(
        {
          personType: "individual",
          status: "active",
          name: "Maria Silva",
          cpf: "52998224725",
        },
        "firebase-uid-123",
        "corr-1"
      )
    ).rejects.toThrow(ConflictError);
  });

  it("should throw ConflictError if CNPJ already exists in database", async () => {
    vi.mocked(mockRepo.findByCnpj).mockResolvedValueOnce({
      id: "client-existing-pj",
      personType: "legal_entity",
      status: "active",
      companyName: "Acme Corp",
      cnpj: "11444777000161",
      createdAt: new Date(),
      updatedAt: new Date(),
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    await expect(
      useCase.execute(
        {
          personType: "legal_entity",
          status: "active",
          companyName: "Nova Empresa",
          cnpj: "11444777000161",
        },
        "firebase-uid-123",
        "corr-1"
      )
    ).rejects.toThrow(ConflictError);
  });

  it("should reject invalid personType payload through schema validation", async () => {
    await expect(
      useCase.execute(
        {
          personType: "alien",
          status: "active",
          name: "Invalido",
        },
        "uid-1",
        "corr-1"
      )
    ).rejects.toThrow();
  });
});
