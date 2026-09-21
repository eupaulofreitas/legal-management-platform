import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/infrastructure/auth/auth-guard";
import { DomainError } from "@/domain/errors/domain-errors";
import type { ApiResponse } from "@/types";

export function handleApiError(error: unknown): NextResponse<ApiResponse> {
  if (error instanceof AuthError) {
    return NextResponse.json<ApiResponse>(
      {
        status: "error",
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json<ApiResponse>(
      {
        status: "error",
        error: {
          code: "VALIDATION_ERROR",
          message: "Falha de validação nos dados fornecidos.",
          details: error.flatten(),
        },
      },
      { status: 400 }
    );
  }

  if (error instanceof DomainError) {
    return NextResponse.json<ApiResponse>(
      {
        status: "error",
        error: {
          code: error.code,
          message: error.message,
        },
      },
      { status: error.statusCode }
    );
  }

  // Erro não tratado - nunca expor stack trace ou detalhes internos
  return NextResponse.json<ApiResponse>(
    {
      status: "error",
      error: {
        code: "INTERNAL_ERROR",
        message: "Ocorreu um erro interno no processamento da solicitação.",
      },
    },
    { status: 500 }
  );
}

export function apiSuccess<T>(data: T, status = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json<ApiResponse<T>>(
    {
      status: "ok",
      data,
    },
    { status }
  );
}
