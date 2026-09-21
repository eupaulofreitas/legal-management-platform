import type { AuditEvent } from "@/domain/entities/client";

export interface CreateAuditInput {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  correlationId: string;
  affectedFields: string[];
  metadata?: Record<string, unknown>;
}

export interface AuditRepositoryPort {
  record(input: CreateAuditInput, tx?: unknown): Promise<AuditEvent>;
  listByEntity(entityType: string, entityId: string): Promise<AuditEvent[]>;
}
