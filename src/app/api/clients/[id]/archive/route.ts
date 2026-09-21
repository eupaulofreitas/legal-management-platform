import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleClientRepository } from "@/infrastructure/repositories/drizzle-client.repository";
import { ArchiveClientUseCase } from "@/application/use-cases/archive-client.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const clientRepository = new DrizzleClientRepository();
const archiveClientUseCase = new ArchiveClientUseCase(clientRepository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json().catch(() => ({}));
    const archived = await archiveClientUseCase.execute(id, body, user.userId, correlationId);

    return apiSuccess(archived);
  } catch (error) {
    return handleApiError(error);
  }
}
