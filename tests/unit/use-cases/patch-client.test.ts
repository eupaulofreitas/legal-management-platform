import { describe, it, expect, vi } from "vitest";
import { PatchClientUseCase } from "@/application/use-cases/patch-client.use-case";
import type { ClientRepositoryPort } from "@/application/ports/client-repository.port";
import { ConflictError } from "@/domain/errors/domain-errors";

describe("PatchClientUseCase", () => {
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

  const useCase = new PatchClientUseCase(mockRepo);

  it("should patch client status without altering archive status", async () => {
    vi.mocked(mockRepo.patch).mockResolvedValueOnce({
      id: "client-1",
      personType: "individual",
      status: "former",
      name: "Maria Silva",
      createdAt: new Date(),
      updatedAt: new Date(),
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    const result = await useCase.execute(
      "client-1",
      { status: "former" },
      "actor-1",
      "corr-1"
    );

    expect(result.status).toBe("former");
    expect(mockRepo.patch).toHaveBeenCalledWith(
      "client-1",
      { status: "former" },
      "actor-1",
      "corr-1"
    );
  });

  it("should throw ConflictError if patched CPF belongs to another client", async () => {
    vi.mocked(mockRepo.findByCpf).mockResolvedValueOnce({
      id: "another-client",
      personType: "individual",
      status: "active",
      name: "Outro Cliente",
      cpf: "52998224725",
      createdAt: new Date(),
      updatedAt: new Date(),
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    await expect(
      useCase.execute(
        "client-1",
        { cpf: "52998224725" },
        "actor-1",
        "corr-1"
      )
    ).rejects.toThrow(ConflictError);
  });

  it("should allow patching CPF if it belongs to the same client", async () => {
    vi.mocked(mockRepo.findByCpf).mockResolvedValueOnce({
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

    vi.mocked(mockRepo.patch).mockResolvedValueOnce({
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
      "client-1",
      { cpf: "52998224725" },
      "actor-1",
      "corr-1"
    );

    expect(result.id).toBe("client-1");
  });

  it("should preserve updated_at changes performed on patch", async () => {
    const pastDate = new Date("2026-01-01T10:00:00Z");
    const updatedDate = new Date("2026-09-20T22:00:00Z");

    vi.mocked(mockRepo.patch).mockResolvedValueOnce({
      id: "client-1",
      personType: "individual",
      status: "active",
      name: "Maria Silva",
      createdAt: pastDate,
      updatedAt: updatedDate,
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    const result = await useCase.execute(
      "client-1",
      { name: "Maria Silva" },
      "actor-1",
      "corr-1"
    );

    expect(result.updatedAt.getTime()).toBeGreaterThan(pastDate.getTime());
  });
});
