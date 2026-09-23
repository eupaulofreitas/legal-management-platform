import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleLegalCaseRepository } from "@/infrastructure/repositories/drizzle-legal-case.repository";
import { CreateLegalCaseUseCase } from "@/application/use-cases/create-legal-case.use-case";
import { ListLegalCasesUseCase } from "@/application/use-cases/list-legal-cases.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleLegalCaseRepository();
const createUseCase = new CreateLegalCaseUseCase(repository);
const listUseCase = new ListLegalCasesUseCase(repository);

export async function GET(request: Request) {
  try {
    await authenticateRequest(request);

    const { searchParams } = new URL(request.url);
    const queryParams: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      queryParams[key] = value;
    });

    const result = await listUseCase.execute(queryParams);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await authenticateRequest(request);
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const created = await createUseCase.execute(body, user.userId, correlationId);

    return apiSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
