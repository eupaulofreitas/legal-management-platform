import { describe, it, expect } from "vitest";
import { validateEnv } from "@/config/env";

describe("Validação de Variáveis de Ambiente (Zod)", () => {
  it("deve carregar com sucesso variáveis válidas e aplicar valores padrão", () => {
    const rawEnv = {
      NODE_ENV: "test",
      PORT: "4000",
      NEXT_PUBLIC_APP_URL: "https://platform.example.com",
    };

    const env = validateEnv(rawEnv);

    expect(env.NODE_ENV).toBe("test");
    expect(env.PORT).toBe(4000);
    expect(env.NEXT_PUBLIC_APP_URL).toBe("https://platform.example.com");
    expect(env.DATABASE_POOL_MIN).toBe(2);
    expect(env.DATABASE_POOL_MAX).toBe(10);
    expect(env.GCP_REGION).toBe("southamerica-east1");
  });

  it("deve rejeitar uma URL inválida para NEXT_PUBLIC_APP_URL", () => {
    const rawEnv = {
      NEXT_PUBLIC_APP_URL: "not-a-valid-url",
    };

    expect(() => validateEnv(rawEnv)).toThrowError(
      /NEXT_PUBLIC_APP_URL deve ser uma URL válida/
    );
  });

  it("deve rejeitar valor inválido para NODE_ENV", () => {
    const rawEnv = {
      NODE_ENV: "invalid-environment",
    };

    expect(() => validateEnv(rawEnv)).toThrow();
  });

  it("deve rejeitar pool de banco de dados com valor inferior a 1", () => {
    const rawEnv = {
      DATABASE_POOL_MIN: "0",
    };

    expect(() => validateEnv(rawEnv)).toThrow();
  });
});
