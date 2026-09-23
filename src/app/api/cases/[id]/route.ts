import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleLegalCaseRepository } from "@/infrastructure/repositories/drizzle-legal-case.repository";
import { GetLegalCaseUseCase } from "@/application/use-cases/get-legal-case.use-case";
import { PatchLegalCaseUseCase } from "@/application/use-cases/patch-legal-case.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleLegalCaseRepository();
const getUseCase = new GetLegalCaseUseCase(repository);
const patchUseCase = new PatchLegalCaseUseCase(repository);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await authenticateRequest(request);
    const { id } = await params;

    const legalCase = await getUseCase.execute(id);
    return apiSuccess(legalCase);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const updated = await patchUseCase.execute(id, body, user.userId, correlationId);

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
