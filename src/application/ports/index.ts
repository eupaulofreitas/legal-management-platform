/**
 * Interfaces de portas da camada de aplicação (Clean Architecture / Hexagonal).
 * Definem contratos para adapters externos (repositórios, serviços de autenticação, etc.).
 */

export * from "./auth.port";
export * from "./client-repository.port";
export * from "./audit-repository.port";
export * from "./conflict-check-repository.port";
export * from "./legal-case-repository.port";
