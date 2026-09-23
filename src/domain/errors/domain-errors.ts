/**
 * Erros padronizados de domínio da plataforma jurídica.
 */

export class DomainError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = "DOMAIN_ERROR") {
    super(message);
    this.name = "DomainError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class NotFoundError extends DomainError {
  constructor(message = "Recurso não encontrado.") {
    super(message, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class ConflictError extends DomainError {
  constructor(message = "Conflito com recurso existente.", code = "CONFLICT") {
    super(message, 409, code);
    this.name = "ConflictError";
  }
}

export class ValidationError extends DomainError {
  constructor(message = "Dados inválidos.") {
    super(message, 400, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = "Acesso negado para esta operação.") {
    super(message, 403, "FORBIDDEN");
    this.name = "ForbiddenError";
  }
}
