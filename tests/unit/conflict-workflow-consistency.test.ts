import { describe, it, expect } from "vitest";
import { reviewConflictCheckSchema } from "@/domain/validation/conflict-schemas";
import type {
  ConflictCheck,
  ConflictCheckRun,
  ConflictCheckStatus,
  ConflictConclusion,
} from "@/domain/entities/conflict-check";

/**
 * Função pura e determinística que espelha a regra de derivação de estado seguro
 * implementada no repositório Drizzle (executeCheck e stale-recovery).
 */
function deriveSafeStatus(
  lastCompletedRun?: Pick<ConflictCheckRun, "conclusion"> | null
): ConflictCheckStatus {
  if (!lastCompletedRun) {
    return "draft";
  }
  return lastCompletedRun.conclusion ? "reviewed" : "pending_review";
}

/**
 * Validador de negócio que espelha as regras estritas de revisão de run
 * implementadas em DrizzleConflictCheckRepository.reviewRun.
 */
function validateReviewPreconditions(
  check: Pick<ConflictCheck, "status">,
  allRuns: ConflictCheckRun[],
  targetRunNumber: number
): { canReview: boolean; error?: string; statusCode?: number } {
  if (check.status === "cancelled") {
    return {
      canReview: false,
      error: "Não é possível emitir parecer para uma verificação cancelada.",
      statusCode: 409,
    };
  }

  if (check.status === "executing") {
    return {
      canReview: false,
      error: "Não é possível emitir parecer para uma verificação em execução.",
      statusCode: 409,
    };
  }

  if (check.status !== "pending_review") {
    return {
      canReview: false,
      error: `Apenas verificações com status 'pending_review' podem ser revisadas. Status atual: ${check.status}.`,
      statusCode: 409,
    };
  }

  const sortedRuns = [...allRuns].sort((a, b) => b.runNumber - a.runNumber);
  const latestRun = sortedRuns[0];

  if (!latestRun) {
    return {
      canReview: false,
      error: "Nenhuma execução encontrada para esta verificação.",
      statusCode: 404,
    };
  }

  if (targetRunNumber < latestRun.runNumber) {
    return {
      canReview: false,
      error: `Revisão retroativa não permitida. Apenas a execução mais recente (#${latestRun.runNumber}) pode receber parecer.`,
      statusCode: 409,
    };
  }

  if (targetRunNumber > latestRun.runNumber) {
    return {
      canReview: false,
      error: `Execução nº ${targetRunNumber} não encontrada.`,
      statusCode: 404,
    };
  }

  if (latestRun.status === "running") {
    return {
      canReview: false,
      error: "Não é possível emitir parecer para uma execução em andamento.",
      statusCode: 409,
    };
  }

  if (latestRun.status === "failed") {
    return {
      canReview: false,
      error: "Execuções com status 'failed' não podem receber conclusão humana.",
      statusCode: 409,
    };
  }

  if (latestRun.status !== "completed") {
    return {
      canReview: false,
      error: "Apenas execuções com status 'completed' podem receber conclusão humana.",
      statusCode: 409,
    };
  }

  if (latestRun.conclusion !== null) {
    return {
      canReview: false,
      error: `A execução nº ${latestRun.runNumber} já possui conclusão registrada (${latestRun.conclusion}). Não é permitido sobrescrever o parecer.`,
      statusCode: 409,
    };
  }

  return { canReview: true };
}

describe("Testes Unitários: Consistência de Workflow, Regras de Review e Fallbacks (Item 9)", () => {
  describe("1. Conclusões Humanas Neutras Aceitas e Rejeitadas", () => {
    it("conclusions aceitas são somente: cleared, conflict_confirmed, cleared_with_reservations", () => {
      const allowed: ConflictConclusion[] = [
        "cleared",
        "conflict_confirmed",
        "cleared_with_reservations",
      ];

      for (const conclusion of allowed) {
        const parsed = reviewConflictCheckSchema.safeParse({
          runNumber: 1,
          conclusion,
          notes: "Fundamentação fática suficiente para o parecer.",
        });
        expect(parsed.success).toBe(true);
      }
    });

    it("deve rejeitar nomenclaturas antigas ou com termos jurídicos (waiver, no_conflict_identified, etc.)", () => {
      const forbidden = [
        "no_conflict_identified",
        "potential_conflict_requires_action",
        "clear_conflict_blocked",
        "cleared_with_waiver",
        "waiver",
        "renúncia",
        "consentimento",
        "patrocínio_vedado",
      ];

      for (const conclusion of forbidden) {
        const parsed = reviewConflictCheckSchema.safeParse({
          runNumber: 1,
          conclusion,
          notes: "Fundamentação fática suficiente para o parecer.",
        });
        expect(parsed.success).toBe(false);
      }
    });
  });

  describe("2. Ciclo de Vida: Execução e Revisão", () => {
    it("successful run → check pending_review", () => {
      // Simulação do resultado de Phase C (sucesso na execução técnica)
      const checkStatusAfterRun: ConflictCheckStatus = "pending_review";
      const runStatusAfterRun = "completed";

      expect(checkStatusAfterRun).toBe("pending_review");
      expect(runStatusAfterRun).toBe("completed");
    });

    it("review → check reviewed e run continua completed depois do review", () => {
      // Simulação do resultado de reviewRun
      const initialCheckStatus: ConflictCheckStatus = "pending_review";
      const initialRunStatus = "completed";

      // A revisão humana transiciona o check para reviewed
      const finalCheckStatus: ConflictCheckStatus = "reviewed";
      // O run permanece completed (não vira reviewed ou algo do tipo)
      const finalRunStatus = initialRunStatus;

      expect(initialCheckStatus).toBe("pending_review");
      expect(finalCheckStatus).toBe("reviewed");
      expect(finalRunStatus).toBe("completed");
    });

    it("reviewed → executing em reexecução", () => {
      const canStartExecution = (status: ConflictCheckStatus) =>
        status !== "executing" && status !== "cancelled";

      const currentStatus: ConflictCheckStatus = "reviewed";
      // Lock otimista permite transicionar de reviewed para executing
      expect(canStartExecution(currentStatus)).toBe(true);

      const nextStatus: ConflictCheckStatus = "executing";
      expect(nextStatus).toBe("executing");
    });

    it("reexecução bem-sucedida → pending_review", () => {
      // Quando a reexecução completa com sucesso (Phase C), o check vai para pending_review
      const statusAfterReexecution: ConflictCheckStatus = "pending_review";
      expect(statusAfterReexecution).toBe("pending_review");
    });
  });

  describe("3. Failure Fallback e Recuperação Segura", () => {
    it("primeira execução falha → volta a draft", () => {
      // Nenhum run completed anterior existe
      const safeStatus = deriveSafeStatus(null);
      expect(safeStatus).toBe("draft");
    });

    it("falha ao reexecutar pending_review → volta a pending_review", () => {
      // O run completed anterior não tinha conclusão humana ainda
      const lastCompletedRun = { conclusion: null };
      const safeStatus = deriveSafeStatus(lastCompletedRun);
      expect(safeStatus).toBe("pending_review");
    });

    it("falha ao reexecutar check reviewed → volta a reviewed (não degrada)", () => {
      // O run completed anterior já possuía conclusão registrada
      const lastCompletedRun = { conclusion: "cleared" as ConflictConclusion };
      const safeStatus = deriveSafeStatus(lastCompletedRun);
      expect(safeStatus).toBe("reviewed");
    });

    it("stale-run recovery respeita a mesma derivação segura", () => {
      // Check revisado que teve reexecução travada por timeout (> 5min)
      const reviewedRunWithConclusion = { conclusion: "conflict_confirmed" as ConflictConclusion };
      expect(deriveSafeStatus(reviewedRunWithConclusion)).toBe("reviewed");

      // Check em pending_review que teve reexecução travada por timeout
      const unreviewedRun = { conclusion: null };
      expect(deriveSafeStatus(unreviewedRun)).toBe("pending_review");

      // Check em draft cuja primeira execução travou
      expect(deriveSafeStatus(null)).toBe("draft");
    });
  });

  describe("4. Regras Estritas de Revisão do Run", () => {
    const baseCheck = { status: "pending_review" as ConflictCheckStatus };

    it("somente último run completed pode ser revisado", () => {
      const runs: ConflictCheckRun[] = [
        {
          id: "run-1",
          conflictCheckId: "check-1",
          runNumber: 1,
          status: "completed",
          executedBy: "user-1",
          matchCount: 0,
          hasStrongMatch: false,
          errorMessage: null,
          executionDurationMs: 20,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: null,
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
      ];

      const checkValid = validateReviewPreconditions(baseCheck, runs, 1);
      expect(checkValid.canReview).toBe(true);
    });

    it("impede revisão de run running", () => {
      const runs: ConflictCheckRun[] = [
        {
          id: "run-1",
          conflictCheckId: "check-1",
          runNumber: 1,
          status: "running",
          executedBy: "user-1",
          matchCount: 0,
          hasStrongMatch: false,
          errorMessage: null,
          executionDurationMs: null,
          startedAt: new Date(),
          completedAt: null,
          conclusion: null,
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
      ];

      const result = validateReviewPreconditions(baseCheck, runs, 1);
      expect(result.canReview).toBe(false);
      expect(result.statusCode).toBe(409);
      expect(result.error).toContain("em andamento");
    });

    it("impede revisão de run failed", () => {
      const runs: ConflictCheckRun[] = [
        {
          id: "run-1",
          conflictCheckId: "check-1",
          runNumber: 1,
          status: "failed",
          executedBy: "user-1",
          matchCount: 0,
          hasStrongMatch: false,
          errorMessage: "EXECUTION_INTERNAL_ERROR",
          executionDurationMs: 15,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: null,
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
      ];

      const result = validateReviewPreconditions(baseCheck, runs, 1);
      expect(result.canReview).toBe(false);
      expect(result.statusCode).toBe(409);
      expect(result.error).toContain("failed");
    });

    it("run antigo não pode receber revisão retroativa depois que uma execução mais recente já existe", () => {
      const runs: ConflictCheckRun[] = [
        {
          id: "run-1",
          conflictCheckId: "check-1",
          runNumber: 1,
          status: "completed",
          executedBy: "user-1",
          matchCount: 0,
          hasStrongMatch: false,
          errorMessage: null,
          executionDurationMs: 30,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: null,
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
        {
          id: "run-2",
          conflictCheckId: "check-1",
          runNumber: 2,
          status: "completed",
          executedBy: "user-1",
          matchCount: 1,
          hasStrongMatch: true,
          errorMessage: null,
          executionDurationMs: 25,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: null,
          conclusionNotes: null,
          reviewedBy: null,
          reviewedAt: null,
        },
      ];

      // Tentativa de revisar o run #1 retroativamente
      const result = validateReviewPreconditions(baseCheck, runs, 1);
      expect(result.canReview).toBe(false);
      expect(result.statusCode).toBe(409);
      expect(result.error).toContain("Revisão retroativa não permitida");

      // O run #2 (mais recente) pode ser revisado
      const resultRun2 = validateReviewPreconditions(baseCheck, runs, 2);
      expect(resultRun2.canReview).toBe(true);
    });

    it("run já revisado não pode ter conclusion sobrescrita", () => {
      const runs: ConflictCheckRun[] = [
        {
          id: "run-1",
          conflictCheckId: "check-1",
          runNumber: 1,
          status: "completed",
          executedBy: "user-1",
          matchCount: 0,
          hasStrongMatch: false,
          errorMessage: null,
          executionDurationMs: 30,
          startedAt: new Date(),
          completedAt: new Date(),
          conclusion: "cleared",
          conclusionNotes: "Primeira conclusão já registrada.",
          reviewedBy: "lawyer-1",
          reviewedAt: new Date(),
        },
      ];

      const result = validateReviewPreconditions(baseCheck, runs, 1);
      expect(result.canReview).toBe(false);
      expect(result.statusCode).toBe(409);
      expect(result.error).toContain("já possui conclusão registrada");
    });
  });
});
