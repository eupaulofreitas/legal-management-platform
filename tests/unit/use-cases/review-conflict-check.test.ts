import { describe, it, expect, vi, beforeEach } from "vitest";
import { ReviewConflictCheckUseCase } from "@/application/use-cases/review-conflict-check.use-case";
import type { ConflictCheckRepositoryPort } from "@/application/ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";

describe("Testes Unitários: ReviewConflictCheckUseCase", () => {
  let repository: ConflictCheckRepositoryPort;
  let useCase: ReviewConflictCheckUseCase;

  const mockReviewedCheck: ConflictCheck = {
    id: "check-123",
    matterDescription: "Consulta inicial de aquisição",
    status: "reviewed", // O check transiciona para reviewed após a conclusão humana
    requestedBy: "actor-123",
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    version: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
    subjects: [],
    runs: [
      {
        id: "run-1",
        conflictCheckId: "check-123",
        runNumber: 1,
        status: "completed", // run técnico permanece completed
        executedBy: "actor-123",
        matchCount: 0,
        hasStrongMatch: false,
        errorMessage: null,
        executionDurationMs: 32,
        startedAt: new Date(),
        completedAt: new Date(),
        conclusion: "cleared", // Conclusão gravada exclusivamente no run
        conclusionNotes: "Nenhuma correspondência relevante identificada.",
        reviewedBy: "actor-123",
        reviewedAt: new Date(),
        matches: [],
      },
    ],
  };

  beforeEach(() => {
    repository = {
      create: vi.fn(),
      findById: vi.fn(),
      list: vi.fn(),
      executeCheck: vi.fn(),
      reviewRun: vi.fn().mockResolvedValue(mockReviewedCheck),
      cancel: vi.fn(),
    };
    useCase = new ReviewConflictCheckUseCase(repository);
  });

  it("deve validar o parecer e registrar a conclusão neutra no run indicado mantendo o run 'completed' e check 'reviewed'", async () => {
    const input = {
      runNumber: 1,
      conclusion: "cleared",
      notes: "Nenhuma correspondência fática identificada.",
    };

    const result = await useCase.execute("check-123", input, "actor-123", "corr-123");

    expect(repository.reviewRun).toHaveBeenCalledWith(
      "check-123",
      expect.objectContaining({
        runNumber: 1,
        conclusion: "cleared",
      }),
      "actor-123",
      "corr-123"
    );
    expect(result.status).toBe("reviewed");
    expect(result.runs?.[0]?.status).toBe("completed");
    expect(result.runs?.[0]?.conclusion).toBe("cleared");
    expect(result.runs?.[0]?.reviewedBy).toBe("actor-123");
  });

  it("deve rejeitar parecer com justificativa insuficiente", async () => {
    const invalidInput = {
      runNumber: 1,
      conclusion: "cleared",
      notes: "ok", // Menor que 5 caracteres
    };

    await expect(
      useCase.execute("check-123", invalidInput, "actor-123", "corr-123")
    ).rejects.toThrow();
    expect(repository.reviewRun).not.toHaveBeenCalled();
  });
});
