import { describe, it, expect } from "vitest";
import { GET } from "@/app/api/health/route";
import type { HealthCheckResponse } from "@/types";

describe("GET /api/health - Endpoint de Health Check", () => {
  it("deve retornar HTTP 200 com JSON contendo status 'ok' e nome do serviço", async () => {
    const response = await GET();

    expect(response.status).toBe(200);

    const contentType = response.headers.get("content-type");
    expect(contentType).toContain("application/json");

    const body = (await response.json()) as HealthCheckResponse;

    expect(body).toEqual({
      status: "ok",
      service: "legal-management-platform",
    });

    // Garante que não expõe secrets ou chaves indesejadas
    expect(Object.keys(body)).toEqual(["status", "service"]);
  });

  it("deve configurar cabeçalhos de controle de cache para evitar cache de liveness", async () => {
    const response = await GET();
    const cacheControl = response.headers.get("Cache-Control");

    expect(cacheControl).toContain("no-store");
  });
});
