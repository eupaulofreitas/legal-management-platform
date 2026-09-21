import { eq, and, desc } from "drizzle-orm";
import { getDb } from "../database/client";
import { auditEvents } from "../database/schema/audit";
import type { AuditEvent } from "@/domain/entities/client";
import type { AuditRepositoryPort, CreateAuditInput } from "@/application/ports/audit-repository.port";

export class DrizzleAuditRepository implements AuditRepositoryPort {
  async record(input: CreateAuditInput, tx?: unknown): Promise<AuditEvent> {
    const executor = tx ? (tx as ReturnType<typeof getDb>) : getDb();

    const [inserted] = await executor
      .insert(auditEvents)
      .values({
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        correlationId: input.correlationId,
        affectedFields: input.affectedFields,
        metadata: input.metadata ?? {},
      })
      .returning();

    if (!inserted) {
      throw new Error("Falha ao registrar evento de auditoria.");
    }

    return {
      id: inserted.id,
      actorId: inserted.actorId,
      action: inserted.action,
      entityType: inserted.entityType,
      entityId: inserted.entityId,
      correlationId: inserted.correlationId,
      affectedFields: inserted.affectedFields,
      metadata: inserted.metadata as Record<string, unknown>,
      createdAt: inserted.createdAt,
    };
  }

  async listByEntity(entityType: string, entityId: string): Promise<AuditEvent[]> {
    const db = getDb();
    const rows = await db
      .select()
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.entityType, entityType),
          eq(auditEvents.entityId, entityId)
        )
      )
      .orderBy(desc(auditEvents.createdAt));

    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      correlationId: row.correlationId,
      affectedFields: row.affectedFields,
      metadata: row.metadata as Record<string, unknown>,
      createdAt: row.createdAt,
    }));
  }
}
