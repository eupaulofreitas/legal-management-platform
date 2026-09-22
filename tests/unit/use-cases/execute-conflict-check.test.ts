import { describe, it, expect, vi, beforeEach } from "vitest";
import { ExecuteConflictCheckUseCase } from "@/application/use-cases/execute-conflict-check.use-case";
import type { ConflictCheckRepositoryPort } from "@/application/ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";

describe("Testes Unitários: ExecuteConflictCheckUseCase", () => {
  let repository: ConflictCheckRepositoryPort;
  let useCase: ExecuteConflictCheckUseCase;

  const mockExecutedCheck: ConflictCheck = {
    id: "check-123",
    matterDescription: "Consulta inicial de aquisição",
    status: "pending_review",
    requestedBy: "actor-123",
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    version: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
    subjects: [],
    runs: [
      {
        id: "run-1",
        conflictCheckId: "check-123",
        runNumber: 1,
        status: "completed",
        executedBy: "actor-123",
        matchCount: 1,
        hasStrongMatch: true,
        errorMessage: null,
        executionDurationMs: 45,
        startedAt: new Date(),
        completedAt: new Date(),
        conclusion: null,
        conclusionNotes: null,
        reviewedBy: null,
        reviewedAt: null,
        matches: [
          {
            id: "match-1",
            conflictCheckId: "check-123",
            runId: "run-1",
            subjectId: "subj-1",
            matchedEntityType: "client",
            matchedEntityId: "client-999",
            clientId: "client-999",
            matchType: "DOCUMENT_EXACT",
            signalStrength: "strong",
            matchedField: "cpf",
            entitySnapshot: {
              displayName: "Mariana Ribeiro",
              personType: "individual",
              clientStatus: "active",
              isArchived: false,
              documentMasked: "529.***.***-25",
              contactMasked: null,
              matchedField: "cpf",
            },
            createdAt: new Date(),
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    repository = {
      create: vi.fn(),
      findById: vi.fn(),
      list: vi.fn(),
      executeCheck: vi.fn().mockResolvedValue(mockExecutedCheck),
      reviewRun: vi.fn(),
      cancel: vi.fn(),
    };
    useCase = new ExecuteConflictCheckUseCase(repository);
  });

  it("deve delegar execução da busca para a porta e retornar o check atualizado em 'pending_review'", async () => {
    const result = await useCase.execute("check-123", "actor-123", "corr-123");

    expect(repository.executeCheck).toHaveBeenCalledWith("check-123", "actor-123", "corr-123");
    expect(result.status).toBe("pending_review");
    expect(result.runs?.[0]?.status).toBe("completed");
    expect(result.runs?.[0]?.hasStrongMatch).toBe(true);
  });

  it("garante que falha de run NÃO produz conflict_check.status = failed (fica draft ou pending_review)", async () => {
    const failedCheckDraft: ConflictCheck = {
      ...mockExecutedCheck,
      status: "draft", // Nunca 'failed'
      runs: [
        {
          id: "run-1",
          conflictCheckId: "check-123",
          runNumber: 1,
          status: "failed", // run técnico é failed
          executedBy: "actor-123",
          matchCount: 0,
          hasStrongMatch: false,
          errorMessage: "EXECUTION_INTERNAL_ERROR",
          executionDurationMs: 10,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: null,
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
      ],
    };

    vi.mocked(repository.executeCheck).mockResolvedValueOnce(failedCheckDraft);
    const result = await useCase.execute("check-123", "actor-123", "corr-123");

    expect(result.status).not.toBe("failed");
    expect(result.status).toBe("draft");
    expect(result.runs?.[0]?.status).toBe("failed");
    expect(result.runs?.[0]?.errorMessage).toBe("EXECUTION_INTERNAL_ERROR");
  });

  it("segunda execução deve criar novo run preservando a conclusão humana da primeira execução", async () => {
    const multiRunCheck: ConflictCheck = {
      ...mockExecutedCheck,
      version: 3,
      status: "pending_review",
      runs: [
        {
          id: "run-1",
          conflictCheckId: "check-123",
          runNumber: 1,
          status: "completed",
          executedBy: "actor-123",
          matchCount: 1,
          hasStrongMatch: true,
          errorMessage: null,
          executionDurationMs: 50,
          startedAt: new Date(Date.now() - 100000),
          completedAt: new Date(Date.now() - 90000),
          conclusion: "cleared",
          conclusionNotes: "Primeira análise: sem impedimentos.",
          reviewedBy: "lawyer-1",
          reviewedAt: new Date(Date.now() - 80000),
        },
        {
          id: "run-2",
          conflictCheckId: "check-123",
          runNumber: 2,
          status: "completed",
          executedBy: "actor-123",
          matchCount: 1,
          hasStrongMatch: true,
          errorMessage: null,
          executionDurationMs: 40,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: null, // Nova execução ainda aguarda revisão humana
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
      ],
    };

    vi.mocked(repository.executeCheck).mockResolvedValueOnce(multiRunCheck);
    const result = await useCase.execute("check-123", "actor-123", "corr-123");

    expect(result.runs).toHaveLength(2);
    expect(result.runs?.[0]?.runNumber).toBe(1);
    expect(result.runs?.[0]?.conclusion).toBe("cleared");
    expect(result.runs?.[1]?.runNumber).toBe(2);
    expect(result.runs?.[1]?.conclusion).toBeNull();
  });

  it("deve propagar erro de concorrência quando houver corrida na execução ou stale recovery", async () => {
    const conflictError = new Error("Conflito de concorrência: recuperação de execução já realizada por outro processo.");
    vi.mocked(repository.executeCheck).mockRejectedValueOnce(conflictError);

    await expect(useCase.execute("check-123", "actor-123", "corr-123")).rejects.toThrow(
      "Conflito de concorrência: recuperação de execução já realizada por outro processo."
    );
  });
});
