import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleClientRepository } from "@/infrastructure/repositories/drizzle-client.repository";
import { RestoreClientUseCase } from "@/application/use-cases/restore-client.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const clientRepository = new DrizzleClientRepository();
const restoreClientUseCase = new RestoreClientUseCase(clientRepository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const restored = await restoreClientUseCase.execute(id, user.userId, correlationId);

    return apiSuccess(restored);
  } catch (error) {
    return handleApiError(error);
  }
}
