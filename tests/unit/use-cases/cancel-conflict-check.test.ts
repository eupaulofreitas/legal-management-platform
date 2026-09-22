import { describe, it, expect, vi, beforeEach } from "vitest";
import { CancelConflictCheckUseCase } from "@/application/use-cases/cancel-conflict-check.use-case";
import type { ConflictCheckRepositoryPort } from "@/application/ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";

describe("Testes Unitários: CancelConflictCheckUseCase", () => {
  let repository: ConflictCheckRepositoryPort;
  let useCase: CancelConflictCheckUseCase;

  const mockCancelledCheck: ConflictCheck = {
    id: "check-123",
    matterDescription: "Consulta inicial de aquisição",
    status: "cancelled",
    requestedBy: "actor-123",
    cancelledBy: "actor-123",
    cancelledAt: new Date(),
    cancelReason: "Cliente desistiu da consulta.",
    version: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
    subjects: [],
    runs: [],
  };

  beforeEach(() => {
    repository = {
      create: vi.fn(),
      findById: vi.fn(),
      list: vi.fn(),
      executeCheck: vi.fn(),
      reviewRun: vi.fn(),
      cancel: vi.fn().mockResolvedValue(mockCancelledCheck),
    };
    useCase = new CancelConflictCheckUseCase(repository);
  });

  it("deve cancelar a verificação com justificativa válida", async () => {
    const input = {
      reason: "Cliente desistiu da contratação.",
    };

    const result = await useCase.execute("check-123", input, "actor-123", "corr-123");

    expect(repository.cancel).toHaveBeenCalledWith(
      "check-123",
      "Cliente desistiu da contratação.",
      "actor-123",
      "corr-123"
    );
    expect(result.status).toBe("cancelled");
  });

  it("deve rejeitar cancelamento sem justificativa válida", async () => {
    const invalidInput = {
      reason: "",
    };

    await expect(
      useCase.execute("check-123", invalidInput, "actor-123", "corr-123")
    ).rejects.toThrow();
    expect(repository.cancel).not.toHaveBeenCalled();
  });
});
