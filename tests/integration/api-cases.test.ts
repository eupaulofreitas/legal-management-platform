import { describe, it, expect, vi, beforeEach } from "vitest";
import { NotFoundError, ConflictError } from "@/domain/errors/domain-errors";

const {
  mockCase,
  mockUpdatedCase,
  mockArchivedCase,
  mockRestoredCase,
  mockClientRelation,
  mockRemovedClientRelation,
  mockParty,
  mockRemovedParty,
} = vi.hoisted(() => {
  const sampleCase = {
    id: "case-uuid-1",
    caseType: "judicial",
    status: "active",
    phase: "knowledge",
    legalArea: "civil",
    title: "Ação de Cobrança Exemplo",
    summary: "Cobrança de dívida de fornecimento",
    caseClass: "Procedimento Comum Cível",
    matterSubject: "Inadimplemento",
    numberingSystem: "cnj",
    processNumber: "0000001-91.2026.8.11.0001",
    normalizedProcessNumber: "00000019120268110001",
    authorityName: "TJSP",
    authorityUnit: "12ª Vara Cível",
    district: "Capital",
    state: "SP",
    city: "São Paulo",
    jurisdictionLevel: "first_instance",
    administrativeSphere: null,
    caseValue: "150000.00",
    currency: "BRL",
    courtSecrecy: false,
    accessClassification: "standard",
    responsibleUserId: "uid-test-123",
    source: "manual",
    openedAt: "2024-01-15",
    filedAt: "2024-01-20",
    closedAt: null,
    archivedAt: null,
    archivedBy: null,
    archiveReason: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    clients: [
      {
        id: "cc-1",
        caseId: "case-uuid-1",
        clientId: "a1111111-1111-4111-a111-111111111111",
        role: "represented",
        isPrimary: true,
        clientName: "Empresa XPTO Ltda",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
    parties: [
      {
        id: "party-uuid-1",
        caseId: "case-uuid-1",
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "Devedor da Silva",
        normalizedName: "devedor da silva",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ],
  };

  return {
    mockCase: sampleCase,
    mockUpdatedCase: { ...sampleCase, title: "Título Atualizado", version: 2 },
    mockArchivedCase: {
      ...sampleCase,
      archivedAt: new Date(),
      archivedBy: "uid-test-123",
      archiveReason: "Acordo homologado",
      version: 2,
    },
    mockRestoredCase: {
      ...sampleCase,
      archivedAt: null,
      archivedBy: null,
      archiveReason: null,
      version: 2,
    },
    mockClientRelation: {
      id: "cc-2",
      caseId: "case-uuid-1",
      clientId: "a2222222-2222-4222-a222-222222222222",
      role: "assistant",
      isPrimary: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    mockRemovedClientRelation: {
      id: "cc-2",
      caseId: "case-uuid-1",
      clientId: "a2222222-2222-4222-a222-222222222222",
      role: "assistant",
      isPrimary: false,
      removedAt: new Date(),
      removedBy: "uid-test-123",
      removalReason: "Substituição",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    mockParty: {
      id: "party-uuid-2",
      caseId: "case-uuid-1",
      side: "opposing",
      proceduralRole: "reu",
      personType: "individual",
      displayName: "Segundo Réu",
      normalizedName: "segundo reu",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    mockRemovedParty: {
      id: "party-uuid-2",
      caseId: "case-uuid-1",
      side: "opposing",
      proceduralRole: "reu",
      personType: "individual",
      displayName: "Segundo Réu",
      normalizedName: "segundo reu",
      removedAt: new Date(),
      removedBy: "uid-test-123",
      removalReason: "Ilegitimidade passiva",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };
});

class AuthError extends Error {
  readonly statusCode: number;
  readonly code: string;
  constructor(message: string, statusCode = 401, code = "UNAUTHORIZED") {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

// Mock da infraestrutura de autenticação
vi.mock("@/infrastructure/auth/auth-guard", () => ({
  AuthError,
  authenticateRequest: vi.fn().mockImplementation(async (req: Request) => {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AuthError("Token de autenticação não fornecido ou inválido.");
    }
    return {
      userId: "uid-test-123",
      email: "advogado@escritorio.adv.br",
      roles: ["lawyer"],
    };
  }),
}));

// Mock do repositório DrizzleLegalCaseRepository
vi.mock("@/infrastructure/repositories/drizzle-legal-case.repository", () => {
  return {
    DrizzleLegalCaseRepository: class {
      create = vi.fn().mockImplementation(async (input: { title?: string; caseType?: string }) => {
        if (input.title === "CNJ Duplicado") {
          throw new ConflictError("Já existe um processo cadastrado com este número CNJ.");
        }
        return { ...mockCase, caseType: input.caseType ?? "judicial", title: input.title ?? mockCase.title };
      });
      findById = vi.fn().mockImplementation(async (id: string) => {
        if (id === "case-uuid-1") return mockCase;
        throw new NotFoundError(`Processo com ID ${id} não encontrado.`);
      });
      list = vi.fn().mockResolvedValue({ items: [mockCase], total: 1 });
      patch = vi.fn().mockImplementation(async (_id: string, input: { version?: number }) => {
        if (input.version === 999) {
          throw new ConflictError("Falha ao atualizar o processo por concorrência de versões.");
        }
        return mockUpdatedCase;
      });
      archive = vi.fn().mockResolvedValue(mockArchivedCase);
      restore = vi.fn().mockResolvedValue(mockRestoredCase);
      addClient = vi.fn().mockImplementation(async (_caseId: string, input: { role?: string }) => {
        if (input.role === "duplicate") {
          throw new ConflictError("Este cliente já está vinculado ativamente a este processo.");
        }
        return mockClientRelation;
      });
      patchClient = vi.fn().mockResolvedValue({ ...mockClientRelation, isPrimary: true });
      removeClient = vi.fn().mockImplementation(async (_caseId: string, relId: string) => {
        if (relId === "non-existent") {
          throw new NotFoundError("Vínculo de cliente não encontrado ou já removido.");
        }
        return mockRemovedClientRelation;
      });
      restoreClient = vi.fn().mockImplementation(async (_caseId: string, _relId: string, input: { expectedVersion?: number }) => {
        if (input.expectedVersion === 999) {
          throw new ConflictError("Conflito ao restaurar cliente.", "PRIMARY_CLIENT_CONFLICT");
        }
        return mockClientRelation;
      });
      addParty = vi.fn().mockImplementation(async (_caseId: string, input: { proceduralRole?: string }) => {
        if (input.proceduralRole === "duplicate") {
          throw new ConflictError("Parte já existente com este papel.", "ACTIVE_PARTY_EXISTS");
        }
        return mockParty;
      });
      patchParty = vi.fn().mockResolvedValue({ ...mockParty, proceduralRole: "executado" });
      removeParty = vi.fn().mockImplementation(async (_caseId: string, partyId: string) => {
        if (partyId === "non-existent") {
          throw new NotFoundError("Parte não encontrada ou já removida.");
        }
        return mockRemovedParty;
      });
      restoreParty = vi.fn().mockImplementation(async (_caseId: string, _partyId: string, input: { expectedVersion?: number }) => {
        if (input.expectedVersion === 999) {
          throw new ConflictError("Conflito ao restaurar parte.", "ACTIVE_PARTY_EXISTS");
        }
        return mockParty;
      });
    },
  };
});

describe("Rotas de API de Processos e Casos (/api/cases)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("GET /api/cases", () => {
    it("deve retornar 401 Unauthorized se não for fornecido cabeçalho de autenticação", async () => {
      const { GET } = await import("@/app/api/cases/route");
      const request = new Request("http://localhost/api/cases");

      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(401);
      expect(json.status).toBe("error");
    });

    it("deve retornar 200 OK com listagem paginada quando autenticado", async () => {
      const { GET } = await import("@/app/api/cases/route");
      const request = new Request("http://localhost/api/cases?page=1&limit=10", {
        headers: { Authorization: "Bearer valid-token" },
      });

      const response = await GET(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.status).toBe("ok");
      expect(json.data.items).toHaveLength(1);
    });

    it("deve filtrar listagem por parâmetros query (tipo, status, área, search)", async () => {
      const { GET } = await import("@/app/api/cases/route");
      const request = new Request(
        "http://localhost/api/cases?type=judicial&status=active&legalArea=civil&search=Cobrança",
        { headers: { Authorization: "Bearer valid-token" } }
      );
      const response = await GET(request);
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.status).toBe("ok");
    });
  });

  describe("POST /api/cases", () => {
    it("deve criar um novo caso judicial com sucesso retornando 201 Created", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "judicial",
        title: "Ação de Cobrança Nova",
        legalArea: "civil",
        clientId: "a1111111-1111-4111-a111-111111111111",
        numberingSystem: "cnj",
        processNumber: "0000001-91.2026.8.11.0001",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.status).toBe("ok");
      expect(json.data.id).toBe("case-uuid-1");
    });

    it("deve criar caso administrativo com sucesso retornando 201 Created", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "administrative",
        title: "Processo Administrativo Fiscal",
        legalArea: "tax",
        clientId: "a1111111-1111-4111-a111-111111111111",
        numberingSystem: "administrative",
        processNumber: "PAF-2024-9999",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.status).toBe("ok");
    });

    it("deve criar caso extrajudicial com sucesso retornando 201 Created", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "extrajudicial",
        title: "Assessoria Societária",
        legalArea: "corporate",
        clientId: "a1111111-1111-4111-a111-111111111111",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.status).toBe("ok");
    });

    it("deve retornar 409 Conflict se número CNJ for duplicado", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "judicial",
        title: "CNJ Duplicado",
        legalArea: "civil",
        clientId: "a1111111-1111-4111-a111-111111111111",
        numberingSystem: "cnj",
        processNumber: "0000001-91.2026.8.11.0001",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      expect(response.status).toBe(409);
    });

    it("deve rejeitar criação sem cliente principal retornando 400 Bad Request", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "judicial",
        title: "Ação Inválida",
        legalArea: "civil",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.status).toBe("error");
    });

    it("deve descartar tentativa de forjar source no body HTTP e manter criação segura", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "judicial",
        title: "Ação com Tentativa de Injeção de Source",
        legalArea: "civil",
        clientId: "a1111111-1111-4111-a111-111111111111",
        source: "import", // Tentativa de forjar source pelo client HTTP
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.status).toBe("ok");
      expect(json.data.source).toBe("manual");
    });

    it("deve rejeitar numberingSystem administrative para caso judicial retornando 400 Bad Request", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "judicial",
        title: "Processo com Numeração Administrativa",
        legalArea: "civil",
        clientId: "a1111111-1111-4111-a111-111111111111",
        numberingSystem: "administrative",
        processNumber: "ADM-12345",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.status).toBe("error");
    });

    it("deve rejeitar legalArea fora do catálogo V1 retornando 400 Bad Request", async () => {
      const { POST } = await import("@/app/api/cases/route");
      const payload = {
        caseType: "judicial",
        title: "Processo com Área Futura Não Catalogada",
        legalArea: "maritime_law",
        clientId: "a1111111-1111-4111-a111-111111111111",
      };

      const request = new Request("http://localhost/api/cases", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const response = await POST(request);
      const json = await response.json();

      expect(response.status).toBe(400);
      expect(json.status).toBe("error");
    });
  });

  describe("Operações em /api/cases/[id]", () => {
    it("GET /api/cases/[id] deve retornar 200 OK para caso existente", async () => {
      const { GET } = await import("@/app/api/cases/[id]/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1", {
        headers: { Authorization: "Bearer valid-token" },
      });

      const response = await GET(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.id).toBe("case-uuid-1");
    });

    it("GET /api/cases/[id] deve retornar 404 Not Found para caso inexistente", async () => {
      const { GET } = await import("@/app/api/cases/[id]/route");
      const request = new Request("http://localhost/api/cases/non-existent-id", {
        headers: { Authorization: "Bearer valid-token" },
      });

      const response = await GET(request, { params: Promise.resolve({ id: "non-existent-id" }) });
      const json = await response.json();

      expect(response.status).toBe(404);
      expect(json.status).toBe("error");
    });

    it("PATCH /api/cases/[id] deve atualizar dados cadastrais com versão concorrente", async () => {
      const { PATCH } = await import("@/app/api/cases/[id]/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          version: 1,
          title: "Título Atualizado",
        }),
      });

      const response = await PATCH(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.version).toBe(2);
    });

    it("PATCH /api/cases/[id] deve retornar 409 Conflict se version divergir (concorrência)", async () => {
      const { PATCH } = await import("@/app/api/cases/[id]/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          version: 999,
          title: "Título Desatualizado",
        }),
      });

      const response = await PATCH(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      expect(response.status).toBe(409);
    });

    it("POST /api/cases/[id]/archive deve arquivar operacionalmente", async () => {
      const { POST } = await import("@/app/api/cases/[id]/archive/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/archive", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Acordo homologado",
          version: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.archivedAt).toBeDefined();
    });

    it("POST /api/cases/[id]/restore deve restaurar o caso", async () => {
      const { POST } = await import("@/app/api/cases/[id]/restore/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/restore", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          version: 2,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.archivedAt).toBeNull();
    });
  });

  describe("Sub-rotas de Clientes com Soft Removal e Versionamento", () => {
    it("POST /api/cases/[id]/clients deve vincular cliente com expectedVersion", async () => {
      const { POST } = await import("@/app/api/cases/[id]/clients/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId: "a2222222-2222-4222-a222-222222222222",
          role: "assistant",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.data.clientId).toBe("a2222222-2222-4222-a222-222222222222");
    });

    it("POST /api/cases/[id]/clients deve retornar 409 Conflict se cliente já ativo no caso", async () => {
      const { POST } = await import("@/app/api/cases/[id]/clients/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          clientId: "a2222222-2222-4222-a222-222222222222",
          role: "duplicate",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      expect(response.status).toBe(409);
    });

    it("PATCH /api/cases/[id]/clients/[relationId] deve atualizar vínculo de cliente", async () => {
      const { PATCH } = await import("@/app/api/cases/[id]/clients/[relationId]/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients/cc-2", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isPrimary: true,
          expectedVersion: 1,
        }),
      });

      const response = await PATCH(request, { params: Promise.resolve({ id: "case-uuid-1", relationId: "cc-2" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.isPrimary).toBe(true);
    });

    it("POST /api/cases/[id]/clients/[relationId]/remove deve retornar 404 se vínculo não existir", async () => {
      const { POST } = await import("@/app/api/cases/[id]/clients/[relationId]/remove/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients/non-existent/remove", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Revogação formal",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", relationId: "non-existent" }) });
      expect(response.status).toBe(404);
    });

    it("POST /api/cases/[id]/clients/[relationId]/remove deve realizar soft removal com justificativa", async () => {
      const { POST } = await import("@/app/api/cases/[id]/clients/[relationId]/remove/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients/cc-2/remove", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Revogação formal de mandato",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", relationId: "cc-2" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.removedAt).toBeDefined();
    });

    it("POST /api/cases/[id]/clients/[relationId]/restore deve retornar 409 Conflict se houver conflito de restore", async () => {
      const { POST } = await import("@/app/api/cases/[id]/clients/[relationId]/restore/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients/cc-2/restore", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: 999,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", relationId: "cc-2" }) });
      expect(response.status).toBe(409);
    });

    it("POST /api/cases/[id]/clients/[relationId]/restore deve restaurar cliente desvinculado", async () => {
      const { POST } = await import("@/app/api/cases/[id]/clients/[relationId]/restore/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/clients/cc-2/restore", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: 2,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", relationId: "cc-2" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.id).toBe("cc-2");
    });
  });

  describe("Sub-rotas de Partes com Soft Removal e Versionamento", () => {
    it("POST /api/cases/[id]/parties deve adicionar parte com expectedVersion", async () => {
      const { POST } = await import("@/app/api/cases/[id]/parties/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          side: "opposing",
          proceduralRole: "reu",
          personType: "individual",
          displayName: "Segundo Réu",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(201);
      expect(json.data.displayName).toBe("Segundo Réu");
    });

    it("POST /api/cases/[id]/parties deve retornar 409 Conflict se parte ativa já existir", async () => {
      const { POST } = await import("@/app/api/cases/[id]/parties/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          side: "opposing",
          proceduralRole: "duplicate",
          personType: "individual",
          displayName: "Segundo Réu",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1" }) });
      expect(response.status).toBe(409);
    });

    it("PATCH /api/cases/[id]/parties/[partyId] deve atualizar papel da parte", async () => {
      const { PATCH } = await import("@/app/api/cases/[id]/parties/[partyId]/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties/party-uuid-1", {
        method: "PATCH",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          proceduralRole: "executado",
          expectedVersion: 1,
        }),
      });

      const response = await PATCH(request, { params: Promise.resolve({ id: "case-uuid-1", partyId: "party-uuid-1" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.proceduralRole).toBe("executado");
    });

    it("POST /api/cases/[id]/parties/[partyId]/remove deve retornar 404 se parte não existir", async () => {
      const { POST } = await import("@/app/api/cases/[id]/parties/[partyId]/remove/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties/non-existent/remove", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Ilegitimidade passiva",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", partyId: "non-existent" }) });
      expect(response.status).toBe(404);
    });

    it("POST /api/cases/[id]/parties/[partyId]/remove deve realizar soft removal com justificativa", async () => {
      const { POST } = await import("@/app/api/cases/[id]/parties/[partyId]/remove/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties/party-uuid-2/remove", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reason: "Ilegitimidade passiva reconhecida",
          expectedVersion: 1,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", partyId: "party-uuid-2" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.removedAt).toBeDefined();
    });

    it("POST /api/cases/[id]/parties/[partyId]/restore deve retornar 409 se houver conflito de restore", async () => {
      const { POST } = await import("@/app/api/cases/[id]/parties/[partyId]/restore/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties/party-uuid-2/restore", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: 999,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", partyId: "party-uuid-2" }) });
      expect(response.status).toBe(409);
    });

    it("POST /api/cases/[id]/parties/[partyId]/restore deve restaurar parte", async () => {
      const { POST } = await import("@/app/api/cases/[id]/parties/[partyId]/restore/route");
      const request = new Request("http://localhost/api/cases/case-uuid-1/parties/party-uuid-2/restore", {
        method: "POST",
        headers: {
          Authorization: "Bearer valid-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expectedVersion: 2,
        }),
      });

      const response = await POST(request, { params: Promise.resolve({ id: "case-uuid-1", partyId: "party-uuid-2" }) });
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.data.id).toBe("party-uuid-2");
    });
  });
});
