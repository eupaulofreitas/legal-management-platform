import { describe, it, expect, vi, beforeEach } from "vitest";
import { CreateConflictCheckUseCase } from "@/application/use-cases/create-conflict-check.use-case";
import type { ConflictCheckRepositoryPort } from "@/application/ports/conflict-check-repository.port";
import type { ConflictCheck } from "@/domain/entities/conflict-check";

describe("Testes Unitários: CreateConflictCheckUseCase", () => {
  let repository: ConflictCheckRepositoryPort;
  let useCase: CreateConflictCheckUseCase;

  const mockConflictCheck: ConflictCheck = {
    id: "check-123",
    matterDescription: "Consulta inicial de aquisição",
    status: "draft",
    requestedBy: "actor-123",
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    subjects: [
      {
        id: "subject-1",
        conflictCheckId: "check-123",
        role: "prospective_client",
        personType: "individual",
        name: "Mariana Ribeiro",
        normalizedName: "mariana ribeiro",
        document: "52998224725",
        documentType: "cpf",
        email: "mariana@exemplo.com.br",
        normalizedEmail: "mariana@exemplo.com.br",
        phone: "11988887777",
        normalizedPhone: "11988887777",
        clientId: null,
        notes: null,
        createdAt: new Date(),
      },
    ],
    runs: [],
  };

  beforeEach(() => {
    repository = {
      create: vi.fn().mockResolvedValue(mockConflictCheck),
      findById: vi.fn(),
      list: vi.fn(),
      executeCheck: vi.fn(),
      reviewRun: vi.fn(),
      cancel: vi.fn(),
    };
    useCase = new CreateConflictCheckUseCase(repository);
  });

  it("deve criar verificação em status 'draft' com subjects válidos", async () => {
    const input = {
      matterDescription: "Consulta inicial de aquisição",
      subjects: [
        {
          role: "prospective_client",
          personType: "individual",
          name: "Mariana Ribeiro",
          document: "52998224725",
          documentType: "cpf",
          email: "mariana@exemplo.com.br",
          phone: "11988887777",
        },
      ],
    };

    const result = await useCase.execute(input, "actor-123", "corr-123");

    expect(repository.create).toHaveBeenCalledTimes(1);
    expect(result.id).toBe("check-123");
    expect(result.status).toBe("draft");
  });

  it("deve rejeitar criação quando dados dos subjects forem inválidos", async () => {
    const invalidInput = {
      matterDescription: "Consulta",
      subjects: [
        {
          role: "prospective_client",
          personType: "individual",
          name: "M", // Muito curto
        },
      ],
    };

    await expect(useCase.execute(invalidInput, "actor-123", "corr-123")).rejects.toThrow();
    expect(repository.create).not.toHaveBeenCalled();
  });
});
