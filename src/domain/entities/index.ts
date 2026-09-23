/**
 * Entidades e regras de domínio da aplicação.
 */

export interface SystemUser {
  readonly id: string;
  readonly email: string;
  readonly createdAt: Date;
}

export * from "./client";
export * from "./conflict-check";
export * from "./legal-case";
