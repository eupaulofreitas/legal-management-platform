import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleLegalCaseRepository } from "@/infrastructure/repositories/drizzle-legal-case.repository";
import { ArchiveLegalCaseUseCase } from "@/application/use-cases/archive-legal-case.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleLegalCaseRepository();
const archiveUseCase = new ArchiveLegalCaseUseCase(repository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const archived = await archiveUseCase.execute(id, body, user.userId, correlationId);

    return apiSuccess(archived);
  } catch (error) {
    return handleApiError(error);
  }
}
