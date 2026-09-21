import { NextResponse } from "next/server";
import type { HealthCheckResponse } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Endpoint de verificação de integridade e liveness do serviço.
 *
 * Utilizado por balanceadores de carga, Google Cloud Run e orquestradores
 * para confirmar que o contêiner está operacional.
 */
export async function GET(): Promise<NextResponse<HealthCheckResponse>> {
  const payload: HealthCheckResponse = {
    status: "ok",
    service: "legal-management-platform",
  };

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
