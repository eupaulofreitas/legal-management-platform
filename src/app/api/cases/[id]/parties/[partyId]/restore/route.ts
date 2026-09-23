import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleLegalCaseRepository } from "@/infrastructure/repositories/drizzle-legal-case.repository";
import { ManageCasePartiesUseCase } from "@/application/use-cases/manage-case-parties.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleLegalCaseRepository();
const manageUseCase = new ManageCasePartiesUseCase(repository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; partyId: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id, partyId } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const restored = await manageUseCase.restoreParty(id, partyId, body, user.userId, correlationId);

    return apiSuccess(restored);
  } catch (error) {
    return handleApiError(error);
  }
}
