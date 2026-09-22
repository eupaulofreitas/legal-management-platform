import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleConflictCheckRepository } from "@/infrastructure/repositories/drizzle-conflict-check.repository";
import { GetConflictCheckUseCase } from "@/application/use-cases/get-conflict-check.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleConflictCheckRepository();
const getUseCase = new GetConflictCheckUseCase(repository);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await authenticateRequest(request);
    const { id } = await params;

    const check = await getUseCase.execute(id);
    return apiSuccess(check);
  } catch (error) {
    return handleApiError(error);
  }
}
