/**
 * Interfaces de portas da camada de aplicação (Clean Architecture / Hexagonal).
 * Definem contratos para adapters externos (repositórios, serviços de autenticação, etc.).
 */

export interface AuthPort {
  verifyIdToken(token: string): Promise<{ uid: string; email?: string }>;
}
