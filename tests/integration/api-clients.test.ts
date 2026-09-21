import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock do DrizzleClientRepository para testes de rota
vi.mock("@/infrastructure/repositories/drizzle-client.repository", () => {
  return {
    DrizzleClientRepository: vi.fn().mockImplementation(() => ({
      create: vi.fn().mockResolvedValue({
        id: "client-test-id",
        personType: "individual",
        status: "active",
        name: "Carlos Advogado",
        cpf: "52998224725",
        createdAt: new Date(),
        updatedAt: new Date(),
        archivedAt: null,
        archivedBy: null,
        archiveReason: null,
        contacts: [],
        addresses: [],
      }),
      findById: vi.fn().mockImplementation((id: string) => {
        if (id === "client-test-id") {
          return Promise.resolve({
            id: "client-test-id",
            personType: "individual",
            status: "active",
            name: "Carlos Advogado",
            cpf: "52998224725",
            createdAt: new Date(),
            updatedAt: new Date(),
            archivedAt: null,
            archivedBy: null,
            archiveReason: null,
            contacts: [],
            addresses: [],
          });
        }
        return Promise.resolve(null);
      }),
      findByCpf: vi.fn().mockResolvedValue(null),
      findByCnpj: vi.fn().mockResolvedValue(null),
      list: vi.fn().mockResolvedValue({
        items: [
          {
            id: "client-test-id",
            personType: "individual",
            status: "active",
            name: "Carlos Advogado",
            cpf: "52998224725",
            createdAt: new Date(),
            updatedAt: new Date(),
            archivedAt: null,
            archivedBy: null,
            archiveReason: null,
            contacts: [],
            addresses: [],
          },
        ],
        total: 1,
      }),
      patch: vi.fn().mockResolvedValue({
        id: "client-test-id",
        personType: "individual",
        status: "former",
        name: "Carlos Advogado",
        cpf: "52998224725",
        createdAt: new Date(),
        updatedAt: new Date(),
        archivedAt: null,
        archivedBy: null,
        archiveReason: null,
        contacts: [],
        addresses: [],
      }),
      archive: vi.fn().mockResolvedValue({
        id: "client-test-id",
        personType: "individual",
        status: "active",
        name: "Carlos Advogado",
        cpf: "52998224725",
        createdAt: new Date(),
        updatedAt: new Date(),
        archivedAt: new Date(),
        archivedBy: "uid-test-123",
        archiveReason: "Motivo teste",
        contacts: [],
        addresses: [],
      }),
      restore: vi.fn().mockResolvedValue({
        id: "client-test-id",
        personType: "individual",
        status: "active",
        name: "Carlos Advogado",
        cpf: "52998224725",
        createdAt: new Date(),
        updatedAt: new Date(),
        archivedAt: null,
        archivedBy: null,
        archiveReason: null,
        contacts: [],
        addresses: [],
      }),
    })),
  };
});

// Mock da infraestrutura de autenticação Firebase Admin
vi.mock("@/infrastructure/auth/firebase-admin", () => ({
  getFirebaseAdminAuth: vi.fn().mockReturnValue({
    verifyIdToken: vi.fn().mockImplementation((token: string) => {
      if (token === "valid-test-token") {
        return Promise.resolve({
          uid: "uid-test-123",
          email: "lawyer@office.com",
        });
      }
      throw new Error("Token inválido.");
    }),
  }),
}));

import { GET as listClientsHandler, POST as createClientHandler } from "@/app/api/clients/route";
import { GET as getClientHandler, PATCH as patchClientHandler } from "@/app/api/clients/[id]/route";
import { POST as archiveHandler } from "@/app/api/clients/[id]/archive/route";
import { POST as restoreHandler } from "@/app/api/clients/[id]/restore/route";

describe("Clients API Route Handlers (Route/API Tests)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Authentication Guard (Deny-by-default)", () => {
    it("should return HTTP 401 when Authorization header is absent", async () => {
      const request = new Request("http://localhost:3000/api/clients", {
        method: "GET",
      });

      const response = await listClientsHandler(request);
      expect(response.status).toBe(401);

      const json = await response.json();
      expect(json.status).toBe("error");
      expect(json.error.code).toBe("UNAUTHORIZED");
    });

    it("should return HTTP 401 when Bearer token is invalid", async () => {
      const request = new Request("http://localhost:3000/api/clients", {
        method: "GET",
        headers: {
          authorization: "Bearer invalid-token",
        },
      });

      const response = await listClientsHandler(request);
      expect(response.status).toBe(401);

      const json = await response.json();
      expect(json.status).toBe("error");
      expect(json.error.code).toBe("UNAUTHORIZED");
    });
  });

  describe("GET /api/clients", () => {
    it("should return HTTP 200 with clients list for authenticated request", async () => {
      const request = new Request("http://localhost:3000/api/clients?page=1&limit=10", {
        method: "GET",
        headers: {
          authorization: "Bearer valid-test-token",
        },
      });

      const response = await listClientsHandler(request);
      expect(response.status).toBe(200);

      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.items).toHaveLength(1);
      expect(json.data.pagination.total).toBe(1);
    });
  });

  describe("POST /api/clients", () => {
    it("should return HTTP 201 when creating a valid client", async () => {
      const request = new Request("http://localhost:3000/api/clients", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-test-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          personType: "individual",
          status: "active",
          name: "Carlos Advogado",
          cpf: "52998224725",
        }),
      });

      const response = await createClientHandler(request);
      expect(response.status).toBe(201);

      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.id).toBe("client-test-id");
      expect(json.data.name).toBe("Carlos Advogado");
    });

    it("should return HTTP 400 when body fails Zod validation", async () => {
      const request = new Request("http://localhost:3000/api/clients", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-test-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          personType: "individual",
          // missing name
        }),
      });

      const response = await createClientHandler(request);
      expect(response.status).toBe(400);

      const json = await response.json();
      expect(json.status).toBe("error");
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("GET /api/clients/[id]", () => {
    it("should return HTTP 200 for existing client", async () => {
      const request = new Request("http://localhost:3000/api/clients/client-test-id", {
        method: "GET",
        headers: {
          authorization: "Bearer valid-test-token",
        },
      });

      const response = await getClientHandler(request, {
        params: Promise.resolve({ id: "client-test-id" }),
      });
      expect(response.status).toBe(200);

      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.id).toBe("client-test-id");
    });

    it("should return HTTP 404 for non-existent client", async () => {
      const request = new Request("http://localhost:3000/api/clients/non-existent", {
        method: "GET",
        headers: {
          authorization: "Bearer valid-test-token",
        },
      });

      const response = await getClientHandler(request, {
        params: Promise.resolve({ id: "non-existent" }),
      });
      expect(response.status).toBe(404);

      const json = await response.json();
      expect(json.status).toBe("error");
      expect(json.error.code).toBe("NOT_FOUND");
    });
  });

  describe("PATCH /api/clients/[id]", () => {
    it("should return HTTP 200 on partial update", async () => {
      const request = new Request("http://localhost:3000/api/clients/client-test-id", {
        method: "PATCH",
        headers: {
          authorization: "Bearer valid-test-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          status: "former",
        }),
      });

      const response = await patchClientHandler(request, {
        params: Promise.resolve({ id: "client-test-id" }),
      });
      expect(response.status).toBe(200);

      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.status).toBe("former");
    });
  });

  describe("POST /api/clients/[id]/archive and /restore", () => {
    it("should archive client returning HTTP 200", async () => {
      const request = new Request("http://localhost:3000/api/clients/client-test-id/archive", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-test-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          reason: "Motivo teste",
        }),
      });

      const response = await archiveHandler(request, {
        params: Promise.resolve({ id: "client-test-id" }),
      });
      expect(response.status).toBe(200);

      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.status).toBe("active");
    });

    it("should restore client returning HTTP 200", async () => {
      const request = new Request("http://localhost:3000/api/clients/client-test-id/restore", {
        method: "POST",
        headers: {
          authorization: "Bearer valid-test-token",
        },
      });

      const response = await restoreHandler(request, {
        params: Promise.resolve({ id: "client-test-id" }),
      });
      expect(response.status).toBe(200);

      const json = await response.json();
      expect(json.status).toBe("ok");
      expect(json.data.status).toBe("active");
    });
  });
});
