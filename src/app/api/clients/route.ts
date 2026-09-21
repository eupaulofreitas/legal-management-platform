import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleClientRepository } from "@/infrastructure/repositories/drizzle-client.repository";
import { CreateClientUseCase } from "@/application/use-cases/create-client.use-case";
import { ListClientsUseCase } from "@/application/use-cases/list-clients.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const clientRepository = new DrizzleClientRepository();
const createClientUseCase = new CreateClientUseCase(clientRepository);
const listClientsUseCase = new ListClientsUseCase(clientRepository);

export async function GET(request: Request) {
  try {
    await authenticateRequest(request);

    const { searchParams } = new URL(request.url);
    const queryParams: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      queryParams[key] = value;
    });

    const result = await listClientsUseCase.execute(queryParams);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await authenticateRequest(request);
    const correlationId = request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const created = await createClientUseCase.execute(body, user.userId, correlationId);

    return apiSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
