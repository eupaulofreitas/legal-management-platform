import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getEnv } from "@/config/env";
import * as schema from "./schema";

let pool: Pool | null = null;
let dbInstance: NodePgDatabase<typeof schema> | null = null;

/**
 * Obtém ou inicializa a pool de conexão do PostgreSQL.
 * Em ambientes serverless como Google Cloud Run, o pool é mantido enquanto a instância estiver ativa.
 */
export function getDbPool(): Pool {
  if (!pool) {
    const env = getEnv();
    if (!env.DATABASE_URL) {
      throw new Error(
        "DATABASE_URL não está configurada no ambiente. Configure a variável no .env.local para acessar o banco."
      );
    }

    pool = new Pool({
      connectionString: env.DATABASE_URL,
      min: env.DATABASE_POOL_MIN,
      max: env.DATABASE_POOL_MAX,
    });
  }

  return pool;
}

/**
 * Retorna a instância tipada do Drizzle ORM conectada ao banco de dados.
 */
export function getDb(): NodePgDatabase<typeof schema> {
  if (!dbInstance) {
    const dbPool = getDbPool();
    dbInstance = drizzle(dbPool, { schema });
  }

  return dbInstance;
}
