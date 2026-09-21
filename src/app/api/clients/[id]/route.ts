import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleClientRepository } from "@/infrastructure/repositories/drizzle-client.repository";
import { GetClientUseCase } from "@/application/use-cases/get-client.use-case";
import { PatchClientUseCase } from "@/application/use-cases/patch-client.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const clientRepository = new DrizzleClientRepository();
const getClientUseCase = new GetClientUseCase(clientRepository);
const patchClientUseCase = new PatchClientUseCase(clientRepository);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await authenticateRequest(request);
    const { id } = await params;

    const client = await getClientUseCase.execute(id);
    return apiSuccess(client);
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
    const updated = await patchClientUseCase.execute(id, body, user.userId, correlationId);

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
