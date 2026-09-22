import { or, isNull, and, isNotNull, eq } from "drizzle-orm";
import { getDb } from "./client";
import { clients } from "./schema/clients";
import { normalizeSearchName } from "@/domain/validation/document-validators";

export interface BackfillStats {
  scanned: number;
  updated: number;
  durationMs: number;
}

/**
 * Script utilitário idempotente para backfill das colunas de normalização em clients.
 * Executa estritamente a função de domínio TypeScript normalizeSearchName.
 * Pode ser invocado em rotina de homologação/migração com banco PostgreSQL real.
 */
export async function backfillClientNormalization(batchSize = 100): Promise<BackfillStats> {
  const startTime = Date.now();
  const db = getDb();
  let updatedCount = 0;
  let scannedCount = 0;

  // Busca clientes que possuam algum nome preenchido mas a coluna normalizada ainda nula
  const pendingClients = await db
    .select({
      id: clients.id,
      name: clients.name,
      companyName: clients.companyName,
      tradeName: clients.tradeName,
    })
    .from(clients)
    .where(
      or(
        and(isNotNull(clients.name), isNull(clients.normalizedName)),
        and(isNotNull(clients.companyName), isNull(clients.normalizedCompanyName)),
        and(isNotNull(clients.tradeName), isNull(clients.normalizedTradeName))
      )
    )
    .limit(batchSize);

  scannedCount = pendingClients.length;

  for (const client of pendingClients) {
    const normName = client.name ? normalizeSearchName(client.name) : null;
    const normCompany = client.companyName ? normalizeSearchName(client.companyName) : null;
    const normTrade = client.tradeName ? normalizeSearchName(client.tradeName) : null;

    await db
      .update(clients)
      .set({
        normalizedName: normName,
        normalizedCompanyName: normCompany,
        normalizedTradeName: normTrade,
        updatedAt: new Date(),
      })
      .where(eq(clients.id, client.id));

    updatedCount++;
  }

  const durationMs = Date.now() - startTime;
  return {
    scanned: scannedCount,
    updated: updatedCount,
    durationMs,
  };
}
