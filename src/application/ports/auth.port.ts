/**
 * Contrato de porta para autenticação e verificação de tokens JWT.
 */

export interface AuthenticatedUser {
  userId: string;
  email?: string;
}

export interface AuthPort {
  verifyIdToken(token: string): Promise<AuthenticatedUser>;
}
