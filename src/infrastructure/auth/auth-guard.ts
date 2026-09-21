import { getFirebaseAdminAuth } from "./firebase-admin";
import type { AuthenticatedUser, AuthPort } from "@/application/ports/auth.port";

export class AuthError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 401, code = "UNAUTHORIZED") {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Autentica uma requisição HTTP via Bearer Token do Firebase Authentication.
 * Deny-by-default: Rejeita chamadas anônimas, ausentes ou inválidas.
 */
export async function authenticateRequest(
  request: Request,
  customAuthPort?: AuthPort
): Promise<AuthenticatedUser> {
  const authHeader = request.headers.get("authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthError(
      "Cabeçalho de autorização ausente ou mal formatado. Envie 'Authorization: Bearer <token>'."
    );
  }

  const token = authHeader.substring(7).trim();

  if (!token) {
    throw new AuthError("Token de autorização não fornecido.");
  }

  // Se um verificador injetado foi fornecido (ex: testes de integração/mocks), utiliza-o
  if (customAuthPort) {
    return customAuthPort.verifyIdToken(token);
  }

  // Comportamento padrão de produção via Firebase Admin SDK
  try {
    const adminAuth = getFirebaseAdminAuth();
    const decodedToken = await adminAuth.verifyIdToken(token);

    return {
      userId: decodedToken.uid,
      email: decodedToken.email,
    };
  } catch (error) {
    const originalMessage = error instanceof Error ? error.message : "Token inválido";
    throw new AuthError(`Falha na autenticação do token: ${originalMessage}`, 401);
  }
}
