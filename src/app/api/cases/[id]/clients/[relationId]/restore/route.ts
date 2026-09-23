import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleLegalCaseRepository } from "@/infrastructure/repositories/drizzle-legal-case.repository";
import { ManageCaseClientsUseCase } from "@/application/use-cases/manage-case-clients.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleLegalCaseRepository();
const manageUseCase = new ManageCaseClientsUseCase(repository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; relationId: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id, relationId } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const restored = await manageUseCase.restoreClient(id, relationId, body, user.userId, correlationId);

    return apiSuccess(restored);
  } catch (error) {
    return handleApiError(error);
  }
}
