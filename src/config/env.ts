import { z } from "zod";

/**
 * Schema de validação para as variáveis de ambiente do sistema.
 * Garante tipagem estrita e validação segura de entradas no boot da aplicação.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url("NEXT_PUBLIC_APP_URL deve ser uma URL válida")
    .default("http://localhost:3000"),

  // Banco de Dados Principal
  DATABASE_URL: z.string().optional(),
  DATABASE_POOL_MIN: z.coerce.number().min(1).default(2),
  DATABASE_POOL_MAX: z.coerce.number().min(1).default(10),

  // Google Cloud Platform
  GCP_PROJECT_ID: z.string().optional(),
  GCP_REGION: z.string().default("southamerica-east1"),

  // Firebase Authentication - Client-Side (públicas)
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),

  // Firebase Authentication - Server-Side Privilegiado
  FIREBASE_PROJECT_ID: z.string().optional(),

  // Gemini API (Server-Side estrito)
  GEMINI_API_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validador puro para variáveis de ambiente, permitindo testes unitários isolados.
 */
export function validateEnv(rawEnv: Record<string, unknown>): Env {
  const result = envSchema.safeParse(rawEnv);

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `[${issue.path.join(".")}]: ${issue.message}`)
      .join("\n");
    throw new Error(`Falha na validação de variáveis de ambiente:\n${issues}`);
  }

  return result.data;
}

/**
 * Instância singleton das configurações do ambiente validada.
 */
let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (!cachedEnv) {
    cachedEnv = validateEnv(process.env);
  }
  return cachedEnv;
}
