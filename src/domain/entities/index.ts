/**
 * Entidades e regras de domínio da aplicação.
 * As entidades jurídicas de negócio serão introduzidas em fases posteriores.
 */

export interface SystemUser {
  readonly id: string;
  readonly email: string;
  readonly createdAt: Date;
}
