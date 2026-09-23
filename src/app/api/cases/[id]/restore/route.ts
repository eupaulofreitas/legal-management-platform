import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleLegalCaseRepository } from "@/infrastructure/repositories/drizzle-legal-case.repository";
import { RestoreLegalCaseUseCase } from "@/application/use-cases/restore-legal-case.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleLegalCaseRepository();
const restoreUseCase = new RestoreLegalCaseUseCase(repository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    let body = {};
    try {
      body = await request.json();
    } catch {
      // Body vazio é aceito na restauração
    }

    const restored = await restoreUseCase.execute(id, body, user.userId, correlationId);
    return apiSuccess(restored);
  } catch (error) {
    return handleApiError(error);
  }
}
