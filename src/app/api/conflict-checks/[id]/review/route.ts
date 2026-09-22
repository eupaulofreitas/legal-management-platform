import { authenticateRequest } from "@/infrastructure/auth/auth-guard";
import { DrizzleConflictCheckRepository } from "@/infrastructure/repositories/drizzle-conflict-check.repository";
import { ReviewConflictCheckUseCase } from "@/application/use-cases/review-conflict-check.use-case";
import { apiSuccess, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const repository = new DrizzleConflictCheckRepository();
const reviewUseCase = new ReviewConflictCheckUseCase(repository);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await params;
    const correlationId =
      request.headers.get("x-correlation-id") ?? crypto.randomUUID();

    const body = await request.json();
    const reviewed = await reviewUseCase.execute(
      id,
      body,
      user.userId,
      correlationId
    );

    return apiSuccess(reviewed);
  } catch (error) {
    return handleApiError(error);
  }
}
