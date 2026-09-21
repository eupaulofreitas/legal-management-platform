/**
 * Tipos fundamentais e utilitários da plataforma.
 */

export interface ApiResponse<T = unknown> {
  status: "ok" | "error";
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface HealthCheckResponse {
  status: "ok";
  service: "legal-management-platform";
}
