import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  mockCheck,
  mockExecutedCheck,
  mockReviewedCheck,
  mockCancelledCheck,
} = vi.hoisted(() => {
  const check = {
    id: "check-uuid-1",
    matterDescription: "Consulta sobre compra e venda",
    status: "draft",
    requestedBy: "uid-test-123",
    cancelledBy: null,
    cancelledAt: null,
    cancelReason: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    subjects: [
      {
        id: "subj-1",
        conflictCheckId: "check-uuid-1",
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

  const executed = {
    ...check,
    status: "pending_review",
    version: 2,
    runs: [
      {
        id: "run-uuid-1",
        conflictCheckId: "check-uuid-1",
        runNumber: 1,
        status: "completed",
        executedBy: "uid-test-123",
        matchCount: 1,
        hasStrongMatch: true,
        errorMessage: null,
        executionDurationMs: 40,
        startedAt: new Date(),
        completedAt: new Date(),
        conclusion: null,
        conclusionNotes: null,
        reviewedBy: null,
        reviewedAt: null,
        matches: [],
      },
    ],
  };

  const reviewed = {
    ...executed,
    status: "reviewed", // O check transiciona para reviewed
    version: 3,
    runs: [
      {
        ...executed.runs[0],
        conclusion: "cleared", // Conclusão neutra
        conclusionNotes: "Homônimo confirmado sem vínculo fático.",
        reviewedBy: "uid-test-123",
        reviewedAt: new Date(),
      },
    ],
  };

  const cancelled = {
    ...check,
    status: "cancelled",
    cancelledBy: "uid-test-123",
    cancelledAt: new Date(),
    cancelReason: "Desistência da parte.",
    version: 2,
  };

  return {
    mockCheck: check,
    mockExecutedCheck: executed,
    mockReviewedCheck: reviewed,
    mockCancelledCheck: cancelled,
  };
});

vi.mock("@/infrastructure/repositories/drizzle-conflict-check.repository", () => {
  return {
    DrizzleConflictCheckRepository: vi.fn().mockImplementation(() => ({
      create: vi.fn().mockResolvedValue(mockCheck),
      findById: vi.fn().mockImplementation((id: string) => {
        if (id === "check-uuid-1") return Promise.resolve(mockCheck);
        return Promise.resolve(null);
      }),
      list: vi.fn().mockResolvedValue({
        items: [mockCheck],
        total: 1,
      }),
      executeCheck: vi.fn().mockResolvedValue(mockExecutedCheck),
      reviewRun: vi.fn().mockResolvedValue(mockReviewedCheck),
      cancel: vi.fn().mockResolvedValue(mockCancelledCheck),
    })),
  };
});

vi.mock("@/infrastructure/auth/auth-guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/infrastructure/auth/auth-guard")>();
  return {
    ...actual,
    authenticateRequest: vi.fn().mockImplementation(async (req: Request) => {
      const auth = req.headers.get("Authorization");
      if (!auth || !auth.startsWith("Bearer ")) {
        throw new actual.AuthError("Token não fornecido ou formato inválido.", 401, "UNAUTHORIZED");
      }
      return {
        userId: "uid-test-123",
        email: "test@office.com",
        role: "admin",
      };
    }),
  };
});

import { POST as createCheck, GET as listChecks } from "@/app/api/conflict-checks/route";
import { GET as getCheck } from "@/app/api/conflict-checks/[id]/route";
import { POST as runCheck } from "@/app/api/conflict-checks/[id]/run/route";
import { POST as reviewCheck } from "@/app/api/conflict-checks/[id]/review/route";
import { POST as cancelCheck } from "@/app/api/conflict-checks/[id]/cancel/route";

describe("Testes de Integração com Fakes: API de Conflito de Interesses", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("POST /api/conflict-checks", () => {
    it("deve rejeitar com 401 se não autenticado (deny-by-default)", async () => {
      const request = new Request("http://localhost/api/conflict-checks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          matterDescription: "Demanda cível nova",
          subjects: [],
        }),
      });

      const response = await createCheck(request);
      expect(response.status).toBe(401);
    });

    it("deve criar verificação com 201 Created quando autenticado e válido", async () => {
      const request = new Request("http://localhost/api/conflict-checks", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-test-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          matterDescription: "Consulta inicial sobre aquisição",
          subjects: [
            {
              role: "prospective_client",
              personType: "individual",
              name: "Mariana Ribeiro",
              document: "52998224725",
              documentType: "cpf",
            },
          ],
        }),
      });

      const response = await createCheck(request);
      expect(response.status).toBe(201);
      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.id).toBe("check-uuid-1");
    });

    it("deve retornar 400 Bad Request se body for inválido", async () => {
      const request = new Request("http://localhost/api/conflict-checks", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-test-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          matterDescription: "Oi", // curto demais
          subjects: [], // sem subjects
        }),
      });

      const response = await createCheck(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.status).toBe("error");
    });
  });

  describe("GET /api/conflict-checks", () => {
    it("deve retornar 401 se não autenticado", async () => {
      const request = new Request("http://localhost/api/conflict-checks");
      const response = await listChecks(request);
      expect(response.status).toBe(401);
    });

    it("deve listar verificações com 200 OK quando autenticado", async () => {
      const request = new Request("http://localhost/api/conflict-checks", {
        headers: {
          Authorization: "Bearer valid-test-token",
        },
      });

      const response = await listChecks(request);
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.data.items).toHaveLength(1);
    });
  });

  describe("GET /api/conflict-checks/[id]", () => {
    it("deve retornar 200 OK para verificação existente", async () => {
      const request = new Request("http://localhost/api/conflict-checks/check-uuid-1", {
        headers: {
          Authorization: "Bearer valid-test-token",
        },
      });

      const response = await getCheck(request, {
        params: Promise.resolve({ id: "check-uuid-1" }),
      });
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.data.id).toBe("check-uuid-1");
    });

    it("deve retornar 404 Not Found para verificação inexistente", async () => {
      const request = new Request("http://localhost/api/conflict-checks/nao-existe", {
        headers: {
          Authorization: "Bearer valid-test-token",
        },
      });

      const response = await getCheck(request, {
        params: Promise.resolve({ id: "nao-existe" }),
      });
      expect(response.status).toBe(404);
    });
  });

  describe("POST /api/conflict-checks/[id]/run", () => {
    it("deve executar a busca e retornar 200 OK com status 'pending_review'", async () => {
      const request = new Request("http://localhost/api/conflict-checks/check-uuid-1/run", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-test-token",
        },
      });

      const response = await runCheck(request, {
        params: Promise.resolve({ id: "check-uuid-1" }),
      });
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.data.status).toBe("pending_review");
    });
  });

  describe("POST /api/conflict-checks/[id]/review", () => {
    it("deve gravar a conclusão neutra no run e retornar 200 OK com o check em 'reviewed'", async () => {
      const request = new Request("http://localhost/api/conflict-checks/check-uuid-1/review", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-test-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          runNumber: 1,
          conclusion: "cleared",
          notes: "Homônimo verificado sem vínculo fático.",
        }),
      });

      const response = await reviewCheck(request, {
        params: Promise.resolve({ id: "check-uuid-1" }),
      });
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.data.status).toBe("reviewed");
      expect(json.data.runs[0].conclusion).toBe("cleared");
      expect(json.data.runs[0].status).toBe("completed");
    });
  });

  describe("POST /api/conflict-checks/[id]/cancel", () => {
    it("deve cancelar com sucesso e retornar 200 OK", async () => {
      const request = new Request("http://localhost/api/conflict-checks/check-uuid-1/cancel", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-test-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Desistência da parte interessada.",
        }),
      });

      const response = await cancelCheck(request, {
        params: Promise.resolve({ id: "check-uuid-1" }),
      });
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.data.status).toBe("cancelled");
    });
  });
});
