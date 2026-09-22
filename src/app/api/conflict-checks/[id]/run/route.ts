import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleConflictCheckRepository } from "@/infrastructure/repositories/drizzle-conflict-check.repository";
import { ExecuteConflictCheckUseCase } from "@/application/use-cases/execute-conflict-check.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleConflictCheckRepository();
const executeUseCase = new ExecuteConflictCheckUseCase(repository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId =
      request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const executed = await executeUseCase.execute(id, user.userId, correlationId);
    return apiSuccess(executed);
  } catch (error) {
    return handleApiError(error);
  }
}
