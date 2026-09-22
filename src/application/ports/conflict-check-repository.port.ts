import type { ConflictCheck } from "@/domain/entities/conflict-check";
import type {
  CreateConflictCheckInput,
  ReviewConflictCheckInput,
  ListConflictChecksQuery,
} from "@/domain/validation/conflict-schemas";

export interface ListConflictChecksResult {
  items: ConflictCheck[];
  total: number;
}

export interface ConflictCheckRepositoryPort {
  create(
    input: CreateConflictCheckInput,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck>;

  findById(id: string): Promise<ConflictCheck | null>;

  list(query: ListConflictChecksQuery): Promise<ListConflictChecksResult>;

  executeCheck(
    id: string,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck>;

  reviewRun(
    id: string,
    input: ReviewConflictCheckInput,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck>;

  cancel(
    id: string,
    reason: string,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck>;
}
