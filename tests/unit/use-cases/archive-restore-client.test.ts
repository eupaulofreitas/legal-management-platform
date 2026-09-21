import { describe, it, expect, vi } from "vitest";
import { ArchiveClientUseCase } from "@/application/use-cases/archive-client.use-case";
import { RestoreClientUseCase } from "@/application/use-cases/restore-client.use-case";
import type { ClientRepositoryPort } from "@/application/ports/client-repository.port";

describe("Archive and Restore Client Use Cases", () => {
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

  it("should archive client preserving status", async () => {
    const archiveUseCase = new ArchiveClientUseCase(mockRepo);
    const now = new Date();

    vi.mocked(mockRepo.archive).mockResolvedValueOnce({
      id: "client-1",
      personType: "individual",
      status: "active", // Note: status remains active!
      name: "Maria Silva",
      createdAt: new Date(),
      updatedAt: now,
      archivedAt: now,
      archivedBy: "actor-1",
      archiveReason: "Cliente inativo temporariamente",
    });

    const result = await archiveUseCase.execute(
      "client-1",
      { reason: "Cliente inativo temporariamente" },
      "actor-1",
      "corr-1"
    );

    expect(result.status).toBe("active");
    expect(result.archivedAt).toEqual(now);
    expect(mockRepo.archive).toHaveBeenCalledWith(
      "client-1",
      "Cliente inativo temporariamente",
      "actor-1",
      "corr-1"
    );
  });

  it("should restore client preserving status", async () => {
    const restoreUseCase = new RestoreClientUseCase(mockRepo);

    vi.mocked(mockRepo.restore).mockResolvedValueOnce({
      id: "client-1",
      personType: "individual",
      status: "active", // Note: status remains active!
      name: "Maria Silva",
      createdAt: new Date(),
      updatedAt: new Date(),
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
    });

    const result = await restoreUseCase.execute(
      "client-1",
      "actor-1",
      "corr-1"
    );

    expect(result.status).toBe("active");
    expect(result.archivedAt).toBeNull();
    expect(mockRepo.restore).toHaveBeenCalledWith("client-1", "actor-1", "corr-1");
  });
});
