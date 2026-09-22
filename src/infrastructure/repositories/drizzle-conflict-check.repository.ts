import { eq, and, or, desc, asc, count, ne, sql, inArray } from "drizzle-orm";
import { getDb } from "../database/client";
import {
  conflictChecks,
  conflictCheckSubjects,
  conflictCheckRuns,
  conflictCheckMatches,
} from "../database/schema/conflict-checks";
import {
  clients,
  clientContacts,
} from "../database/schema/clients";
import { auditEvents } from "../database/schema/audit";
import {
  normalizeDigits,
  normalizeEmail,
  normalizeSearchName,
  maskDocument,
  maskContact,
} from "@/domain/validation/document-validators";
import {
  ConflictError,
  NotFoundError,
  DomainError,
} from "@/domain/errors/domain-errors";
import type {
  ConflictCheck,
  ConflictCheckSubject,
  ConflictCheckRun,
  ConflictCheckMatch,
  ConflictCheckStatus,
  ConflictSubjectRole,
  ConflictRunStatus,
  ConflictConclusion,
  ConflictMatchType,
  ConflictSignalStrength,
  ConflictMatchedEntityType,
} from "@/domain/entities/conflict-check";
import type {
  ConflictCheckRepositoryPort,
  ListConflictChecksResult,
} from "@/application/ports/conflict-check-repository.port";
import type {
  CreateConflictCheckInput,
  ReviewConflictCheckInput,
  ListConflictChecksQuery,
} from "@/domain/validation/conflict-schemas";

export class DrizzleConflictCheckRepository implements ConflictCheckRepositoryPort {
  async create(
    input: CreateConflictCheckInput,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const db = getDb();

    return await db.transaction(async (tx) => {
      // 1. Criação do agregado raiz em status funcional 'draft'
      const [checkRow] = await tx
        .insert(conflictChecks)
        .values({
          matterDescription: input.matterDescription,
          status: "draft",
          requestedBy: actorId,
          version: 1,
        })
        .returning();

      if (!checkRow) {
        throw new DomainError("Falha ao criar verificação de conflito.");
      }

      const checkId = checkRow.id;

      // 2. Inserção dos subjects
      for (const s of input.subjects) {
        const cleanDoc = normalizeDigits(s.document);
        const docDigits = cleanDoc.length > 0 ? cleanDoc : null;
        const normEmail = s.email ? normalizeEmail(s.email) : null;
        const normPhone = s.phone ? normalizeDigits(s.phone) : null;

        await tx.insert(conflictCheckSubjects).values({
          conflictCheckId: checkId,
          role: s.role,
          personType: s.personType,
          name: s.name,
          normalizedName: normalizeSearchName(s.name),
          document: docDigits,
          documentType: docDigits ? s.documentType ?? null : null,
          email: s.email ? s.email.trim() : null,
          normalizedEmail: normEmail && normEmail.length > 0 ? normEmail : null,
          phone: s.phone ? s.phone.trim() : null,
          normalizedPhone: normPhone && normPhone.length > 0 ? normPhone : null,
          clientId: s.clientId ?? null,
          notes: s.notes ?? null,
        });
      }

      // 3. Registro de auditoria seguro sem PII
      await tx.insert(auditEvents).values({
        entityType: "conflict_check",
        entityId: checkId,
        action: "conflict_check.created",
        actorId,
        correlationId,
        affectedFields: ["matterDescription", "subjectCount"],
        metadata: {
          subjectCount: input.subjects.length,
        },
      });

      // Retorna a entidade montada
      const created = await this.findById(checkId);
      if (!created) {
        throw new DomainError("Falha ao recuperar verificação recém-criada.");
      }
      return created;
    });
  }

  async findById(id: string): Promise<ConflictCheck | null> {
    const db = getDb();

    const [checkRow] = await db
      .select()
      .from(conflictChecks)
      .where(eq(conflictChecks.id, id))
      .limit(1);

    if (!checkRow) return null;

    // Carrega os subjects
    const subjectsRows = await db
      .select()
      .from(conflictCheckSubjects)
      .where(eq(conflictCheckSubjects.conflictCheckId, id))
      .orderBy(asc(conflictCheckSubjects.createdAt));

    // Carrega os runs
    const runsRows = await db
      .select()
      .from(conflictCheckRuns)
      .where(eq(conflictCheckRuns.conflictCheckId, id))
      .orderBy(asc(conflictCheckRuns.runNumber));

    // Carrega os matches
    const matchesRows = await db
      .select()
      .from(conflictCheckMatches)
      .where(eq(conflictCheckMatches.conflictCheckId, id))
      .orderBy(asc(conflictCheckMatches.createdAt));

    const matchesMap = new Map<string, ConflictCheckMatch[]>();
    for (const m of matchesRows) {
      const list = matchesMap.get(m.runId) ?? [];
      list.push({
        id: m.id,
        conflictCheckId: m.conflictCheckId,
        runId: m.runId,
        subjectId: m.subjectId,
        matchedEntityType: m.matchedEntityType as ConflictMatchedEntityType,
        matchedEntityId: m.matchedEntityId,
        clientId: m.clientId,
        matchType: m.matchType as ConflictMatchType,
        signalStrength: m.signalStrength as ConflictSignalStrength,
        matchedField: m.matchedField,
        entitySnapshot: m.entitySnapshot as ConflictCheckMatch["entitySnapshot"],
        createdAt: m.createdAt,
      });
      matchesMap.set(m.runId, list);
    }

    const runs: ConflictCheckRun[] = runsRows.map((r) => ({
      id: r.id,
      conflictCheckId: r.conflictCheckId,
      runNumber: r.runNumber,
      status: r.status as ConflictRunStatus,
      executedBy: r.executedBy,
      matchCount: r.matchCount,
      hasStrongMatch: r.hasStrongMatch,
      errorMessage: r.errorMessage,
      executionDurationMs: r.executionDurationMs,
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      conclusion: r.conclusion as ConflictConclusion | null,
      conclusionNotes: r.conclusionNotes,
      reviewedBy: r.reviewedBy,
      reviewedAt: r.reviewedAt,
      matches: matchesMap.get(r.id) ?? [],
    }));

    const subjects: ConflictCheckSubject[] = subjectsRows.map((s) => ({
      id: s.id,
      conflictCheckId: s.conflictCheckId,
      role: s.role as ConflictSubjectRole,
      personType: s.personType as "individual" | "legal_entity",
      name: s.name,
      normalizedName: s.normalizedName,
      document: s.document,
      documentType: s.documentType as "cpf" | "cnpj" | null,
      email: s.email,
      normalizedEmail: s.normalizedEmail,
      phone: s.phone,
      normalizedPhone: s.normalizedPhone,
      clientId: s.clientId,
      notes: s.notes,
      createdAt: s.createdAt,
    }));

    return {
      id: checkRow.id,
      matterDescription: checkRow.matterDescription,
      status: checkRow.status as ConflictCheckStatus,
      requestedBy: checkRow.requestedBy,
      cancelledBy: checkRow.cancelledBy,
      cancelledAt: checkRow.cancelledAt,
      cancelReason: checkRow.cancelReason,
      version: checkRow.version,
      createdAt: checkRow.createdAt,
      updatedAt: checkRow.updatedAt,
      subjects,
      runs,
    };
  }

  async list(query: ListConflictChecksQuery): Promise<ListConflictChecksResult> {
    const db = getDb();
    const whereConditions = [];

    if (query.status) {
      whereConditions.push(eq(conflictChecks.status, query.status));
    }

    if (query.q && query.q.trim().length > 0) {
      const q = `%${query.q.trim()}%`;
      whereConditions.push(sql`${conflictChecks.matterDescription} ILIKE ${q}`);
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    const countRows = await db
      .select({ totalCount: count() })
      .from(conflictChecks)
      .where(whereClause);
    const total = Number(countRows[0]?.totalCount ?? 0);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const rows = await db
      .select()
      .from(conflictChecks)
      .where(whereClause)
      .orderBy(desc(conflictChecks.createdAt))
      .limit(limit)
      .offset(offset);

    // Carrega subjects e runs para os itens da página
    const items: ConflictCheck[] = [];
    for (const r of rows) {
      const entity = await this.findById(r.id);
      if (entity) items.push(entity);
    }

    return {
      items,
      total,
    };
  }

  async executeCheck(
    id: string,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const db = getDb();
    const startTime = Date.now();

    // Verificação de existência
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundError("Verificação de conflito não encontrada.");
    }

    if (existing.status === "cancelled") {
      throw new ConflictError("Não é possível executar uma verificação cancelada.");
    }

    // =========================================================================
    // FASE A: Transação Curta para Aquisição do Lock de Execução e Recuperação de Stale Run
    // =========================================================================
    let runId: string;
    let nextRunNumber: number;

    try {
      const phaseAResult = await db.transaction(async (tx) => {
        // Detecção e recuperação de Stale Run (> 5 minutos em 'running')
        if (existing.status === "executing") {
          const [staleRun] = await tx
            .select()
            .from(conflictCheckRuns)
            .where(
              and(
                eq(conflictCheckRuns.conflictCheckId, id),
                eq(conflictCheckRuns.status, "running")
              )
            )
            .orderBy(desc(conflictCheckRuns.runNumber))
            .limit(1);

          const isStale =
            staleRun &&
            Date.now() - new Date(staleRun.startedAt).getTime() > 5 * 60 * 1000;

          if (isStale) {
            // Executa compensação atômica do stale run garantindo proteção contra concorrência
            const recoverRunResult = await tx
              .update(conflictCheckRuns)
              .set({
                status: "failed",
                errorMessage: "EXECUTION_TIMEOUT_STALE_RUN",
                completedAt: new Date(),
              })
              .where(
                and(
                  eq(conflictCheckRuns.id, staleRun.id),
                  eq(conflictCheckRuns.status, "running")
                )
              );

            if (recoverRunResult.rowCount === 0) {
              throw new ConflictError("Conflito de concorrência: recuperação de execução já realizada por outro processo.");
            }

            // Deriva o estado seguro através do histórico do último run completed
            const [lastCompletedRun] = await tx
              .select()
              .from(conflictCheckRuns)
              .where(
                and(
                  eq(conflictCheckRuns.conflictCheckId, id),
                  eq(conflictCheckRuns.status, "completed"),
                  ne(conflictCheckRuns.id, staleRun.id)
                )
              )
              .orderBy(desc(conflictCheckRuns.runNumber))
              .limit(1);

            const safeStatus: ConflictCheckStatus = lastCompletedRun
              ? (lastCompletedRun.conclusion ? "reviewed" : "pending_review")
              : "draft";

            const updateCheckResult = await tx
              .update(conflictChecks)
              .set({
                status: safeStatus,
                version: existing.version + 1,
                updatedAt: new Date(),
              })
              .where(
                and(
                  eq(conflictChecks.id, id),
                  eq(conflictChecks.version, existing.version)
                )
              );

            if (updateCheckResult.rowCount === 0) {
              throw new ConflictError("Conflito de concorrência: o registro foi modificado por outro processo.");
            }

            existing.version += 1;
            existing.status = safeStatus;
          } else {
            throw new ConflictError("A verificação já está em execução neste momento.");
          }
        }

        // Lock Otimista: transiciona de draft ou pending_review para executing
        const updateResult = await tx
          .update(conflictChecks)
          .set({
            status: "executing",
            version: existing.version + 1,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(conflictChecks.id, id),
              eq(conflictChecks.version, existing.version),
              ne(conflictChecks.status, "executing")
            )
          );

        if (updateResult.rowCount === 0) {
          throw new ConflictError(
            "Conflito de concorrência: o registro foi modificado ou iniciado por outro operador."
          );
        }

        // Calcula próximo runNumber
        const [maxRow] = await tx
          .select({ maxRun: sql<number>`COALESCE(MAX(${conflictCheckRuns.runNumber}), 0)` })
          .from(conflictCheckRuns)
          .where(eq(conflictCheckRuns.conflictCheckId, id));

        const runNumber = (maxRow?.maxRun ?? 0) + 1;

        // Cria o registro da nova execução técnica em status 'running'
        const [createdRun] = await tx
          .insert(conflictCheckRuns)
          .values({
            conflictCheckId: id,
            runNumber,
            status: "running",
            executedBy: actorId,
            startedAt: new Date(),
          })
          .returning();

        if (!createdRun) {
          throw new DomainError("Falha ao inicializar corrida de verificação.");
        }

        return { runId: createdRun.id, nextRunNumber: runNumber, currentVersion: existing.version + 1 };
      });

      runId = phaseAResult.runId;
      nextRunNumber = phaseAResult.nextRunNumber;
    } catch (err) {
      if (err instanceof ConflictError || err instanceof DomainError || err instanceof NotFoundError) {
        throw err;
      }
      throw new DomainError(`Erro ao iniciar execução: ${(err as Error).message}`);
    }

    // =========================================================================
    // FASE B: Leitura Determinística em Cascata (Read-Only sem travas)
    // =========================================================================
    try {
      const subjects = await db
        .select()
        .from(conflictCheckSubjects)
        .where(eq(conflictCheckSubjects.conflictCheckId, id));

      const detectedMatches: Array<{
        conflictCheckId: string;
        runId: string;
        subjectId: string;
        matchedEntityType: ConflictMatchedEntityType;
        matchedEntityId: string;
        clientId: string | null;
        matchType: ConflictMatchType;
        signalStrength: ConflictSignalStrength;
        matchedField: string;
        entitySnapshot: ConflictCheckMatch["entitySnapshot"];
      }> = [];

      const dedupSet = new Set<string>();

      for (const subject of subjects) {
        // 1. Busca por Documento Fiscal Exato (STRONG)
        if (subject.document && subject.document.length > 0) {
          let clientRows: Array<typeof clients.$inferSelect> = [];
          if (subject.personType === "individual" && subject.document.length === 11) {
            clientRows = await db
              .select()
              .from(clients)
              .where(eq(clients.cpf, subject.document));
          } else if (subject.personType === "legal_entity" && subject.document.length === 14) {
            clientRows = await db
              .select()
              .from(clients)
              .where(eq(clients.cnpj, subject.document));
          }

          for (const c of clientRows) {
            const field = subject.personType === "individual" ? "cpf" : "cnpj";
            const dedupKey = `${runId}_${subject.id}_DOCUMENT_EXACT_client_${c.id}_${field}`;
            if (!dedupSet.has(dedupKey)) {
              dedupSet.add(dedupKey);
              detectedMatches.push({
                conflictCheckId: id,
                runId,
                subjectId: subject.id,
                matchedEntityType: "client",
                matchedEntityId: c.id,
                clientId: c.id,
                matchType: "DOCUMENT_EXACT",
                signalStrength: "strong",
                matchedField: field,
                entitySnapshot: {
                  displayName: c.name || c.companyName || c.tradeName || "Cliente",
                  personType: c.personType as "individual" | "legal_entity",
                  clientStatus: c.status,
                  isArchived: !!c.archivedAt,
                  documentMasked: maskDocument(c.cpf || c.cnpj),
                  contactMasked: null,
                  matchedField: field,
                },
              });
            }
          }
        }

        // 2. Busca por Nome Normalizado Exato (MEDIUM)
        // NAME_EXACT significa igualdade estrita após normalizeSearchName
        if (subject.normalizedName && subject.normalizedName.length >= 2) {
          const matchingClients = await db
            .select()
            .from(clients)
            .where(
              or(
                eq(clients.normalizedName, subject.normalizedName),
                eq(clients.normalizedCompanyName, subject.normalizedName),
                eq(clients.normalizedTradeName, subject.normalizedName)
              )
            );

          for (const c of matchingClients) {
            let matchedField = "normalized_name";
            if (c.normalizedCompanyName === subject.normalizedName) {
              matchedField = "normalized_company_name";
            } else if (c.normalizedTradeName === subject.normalizedName) {
              matchedField = "normalized_trade_name";
            }

            const dedupKey = `${runId}_${subject.id}_NAME_EXACT_client_${c.id}_${matchedField}`;
            if (!dedupSet.has(dedupKey)) {
              dedupSet.add(dedupKey);
              detectedMatches.push({
                conflictCheckId: id,
                runId,
                subjectId: subject.id,
                matchedEntityType: "client",
                matchedEntityId: c.id,
                clientId: c.id,
                matchType: "NAME_EXACT",
                signalStrength: "medium",
                matchedField,
                entitySnapshot: {
                  displayName: c.name || c.companyName || c.tradeName || "Cliente",
                  personType: c.personType as "individual" | "legal_entity",
                  clientStatus: c.status,
                  isArchived: !!c.archivedAt,
                  documentMasked: maskDocument(c.cpf || c.cnpj),
                  contactMasked: null,
                  matchedField,
                },
              });
            }
          }
        }

        // 3. Busca por Contatos Cadastrais
        // 3.1 E-mail normalizado exato (MEDIUM)
        if (subject.normalizedEmail && subject.normalizedEmail.length > 0) {
          const emailContacts = await db
            .select({
              contactId: clientContacts.id,
              clientId: clientContacts.clientId,
              value: clientContacts.value,
              clientName: clients.name,
              clientCompanyName: clients.companyName,
              clientPersonType: clients.personType,
              clientStatus: clients.status,
              clientCpf: clients.cpf,
              clientCnpj: clients.cnpj,
              clientArchivedAt: clients.archivedAt,
            })
            .from(clientContacts)
            .innerJoin(clients, eq(clientContacts.clientId, clients.id))
            .where(
              and(
                eq(clientContacts.type, "email"),
                sql`LOWER(TRIM(${clientContacts.value})) = ${subject.normalizedEmail}`
              )
            );

          for (const ec of emailContacts) {
            const dedupKey = `${runId}_${subject.id}_CONTACT_EMAIL_EXACT_client_contact_${ec.contactId}_email`;
            if (!dedupSet.has(dedupKey)) {
              dedupSet.add(dedupKey);
              detectedMatches.push({
                conflictCheckId: id,
                runId,
                subjectId: subject.id,
                matchedEntityType: "client_contact",
                matchedEntityId: ec.contactId,
                clientId: ec.clientId,
                matchType: "CONTACT_EMAIL_EXACT",
                signalStrength: "medium",
                matchedField: "email",
                entitySnapshot: {
                  displayName: ec.clientName || ec.clientCompanyName || "Cliente",
                  personType: ec.clientPersonType as "individual" | "legal_entity",
                  clientStatus: ec.clientStatus,
                  isArchived: !!ec.clientArchivedAt,
                  documentMasked: maskDocument(ec.clientCpf || ec.clientCnpj),
                  contactMasked: maskContact(ec.value, "email"),
                  matchedField: "email",
                },
              });
            }
          }
        }

        // 3.2 Telefone normalizado exato (WEAK) - busca em phone e mobile (não WhatsApp)
        if (subject.normalizedPhone && subject.normalizedPhone.length >= 8) {
          const phoneContacts = await db
            .select({
              contactId: clientContacts.id,
              clientId: clientContacts.clientId,
              value: clientContacts.value,
              clientName: clients.name,
              clientCompanyName: clients.companyName,
              clientPersonType: clients.personType,
              clientStatus: clients.status,
              clientCpf: clients.cpf,
              clientCnpj: clients.cnpj,
              clientArchivedAt: clients.archivedAt,
            })
            .from(clientContacts)
            .innerJoin(clients, eq(clientContacts.clientId, clients.id))
            .where(
              and(
                inArray(clientContacts.type, ["phone", "mobile"]),
                sql`regexp_replace(${clientContacts.value}, '\\D', '', 'g') = ${subject.normalizedPhone}`
              )
            );

          for (const pc of phoneContacts) {
            const dedupKey = `${runId}_${subject.id}_CONTACT_PHONE_EXACT_client_contact_${pc.contactId}_phone`;
            if (!dedupSet.has(dedupKey)) {
              dedupSet.add(dedupKey);
              detectedMatches.push({
                conflictCheckId: id,
                runId,
                subjectId: subject.id,
                matchedEntityType: "client_contact",
                matchedEntityId: pc.contactId,
                clientId: pc.clientId,
                matchType: "CONTACT_PHONE_EXACT",
                signalStrength: "weak",
                matchedField: "phone",
                entitySnapshot: {
                  displayName: pc.clientName || pc.clientCompanyName || "Cliente",
                  personType: pc.clientPersonType as "individual" | "legal_entity",
                  clientStatus: pc.clientStatus,
                  isArchived: !!pc.clientArchivedAt,
                  documentMasked: maskDocument(pc.clientCpf || pc.clientCnpj),
                  contactMasked: maskContact(pc.value, "phone"),
                  matchedField: "phone",
                },
              });
            }
          }
        }
      }

      // =======================================================================
      // FASE C: Transação Curta de Sucesso
      // =======================================================================
      const durationMs = Date.now() - startTime;
      const hasStrong = detectedMatches.some((m) => m.signalStrength === "strong");

      await db.transaction(async (tx) => {
        // 1. Inserção dos matches identificados
        if (detectedMatches.length > 0) {
          await tx.insert(conflictCheckMatches).values(detectedMatches);
        }

        // 2. Atualização do run para 'completed'
        await tx
          .update(conflictCheckRuns)
          .set({
            status: "completed",
            matchCount: detectedMatches.length,
            hasStrongMatch: hasStrong,
            executionDurationMs: durationMs,
            completedAt: new Date(),
          })
          .where(eq(conflictCheckRuns.id, runId));

        // 3. Atualização do check para 'pending_review' (workflow funcional)
        await tx
          .update(conflictChecks)
          .set({
            status: "pending_review",
            updatedAt: new Date(),
          })
          .where(eq(conflictChecks.id, id));

        // 4. Auditoria técnica sem PII
        await tx.insert(auditEvents).values({
          entityType: "conflict_check",
          entityId: id,
          action: "conflict_check.executed",
          actorId,
          correlationId,
          affectedFields: ["status", "runNumber"],
          metadata: {
            runNumber: nextRunNumber,
            matchCount: detectedMatches.length,
            hasStrongMatch: hasStrong,
            durationMs,
          },
        });
      });

      const updated = await this.findById(id);
      if (!updated) {
        throw new DomainError("Falha ao recuperar verificação pós-execução.");
      }
      return updated;
    } catch (execError) {
      // =======================================================================
      // FASE D: Transação Compensatória em Caso de Exceção Técnica
      // =======================================================================
      try {
        const safeErrorCode = (execError instanceof DomainError)
          ? execError.code
          : "EXECUTION_INTERNAL_ERROR";

        await db.transaction(async (tx) => {
          // 1. Marca a execução técnica atual como failed com completedAt e código sanitizado
          await tx
            .update(conflictCheckRuns)
            .set({
              status: "failed",
              errorMessage: safeErrorCode,
              completedAt: new Date(),
            })
            .where(eq(conflictCheckRuns.id, runId));

          // 2. O conflict_check NÃO recebe status failed; retorna a um estado seguro:
          // derivado através do histórico do último run completed (excluindo a execução que acabou de falhar):
          // - último run completed com conclusion -> reviewed
          // - último run completed sem conclusion -> pending_review
          // - nenhum run completed -> draft
          const [lastCompletedRun] = await tx
            .select()
            .from(conflictCheckRuns)
            .where(
              and(
                eq(conflictCheckRuns.conflictCheckId, id),
                eq(conflictCheckRuns.status, "completed"),
                ne(conflictCheckRuns.id, runId)
              )
            )
            .orderBy(desc(conflictCheckRuns.runNumber))
            .limit(1);

          const safeStatus: ConflictCheckStatus = lastCompletedRun
            ? (lastCompletedRun.conclusion ? "reviewed" : "pending_review")
            : "draft";

          await tx
            .update(conflictChecks)
            .set({
              status: safeStatus,
              updatedAt: new Date(),
            })
            .where(eq(conflictChecks.id, id));

          await tx.insert(auditEvents).values({
            entityType: "conflict_check",
            entityId: id,
            action: "conflict_check.execution_failed",
            actorId,
            correlationId,
            affectedFields: ["status", "runNumber"],
            metadata: {
              runNumber: nextRunNumber,
              errorCode: safeErrorCode,
            },
          });
        });
      } catch {
        // Falha de compensação não mascara o erro original de execução
      }

      throw execError;
    }
  }

  async reviewRun(
    id: string,
    input: ReviewConflictCheckInput,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const db = getDb();

    return await db.transaction(async (tx) => {
      // 1. Carrega o check com verificação de concorrência
      const [checkRow] = await tx
        .select()
        .from(conflictChecks)
        .where(eq(conflictChecks.id, id))
        .limit(1);

      if (!checkRow) {
        throw new NotFoundError("Verificação de conflito não encontrada.");
      }

      if (checkRow.status === "cancelled") {
        throw new ConflictError("Não é possível emitir parecer para uma verificação cancelada.");
      }

      if (checkRow.status === "executing") {
        throw new ConflictError("Não é possível emitir parecer para uma verificação em execução.");
      }

      if (checkRow.status !== "pending_review") {
        throw new ConflictError(
          `Apenas verificações com status 'pending_review' podem ser revisadas. Status atual: ${checkRow.status}.`
        );
      }

      // 2. Carrega a execução mais recente da verificação
      const [latestRun] = await tx
        .select()
        .from(conflictCheckRuns)
        .where(eq(conflictCheckRuns.conflictCheckId, id))
        .orderBy(desc(conflictCheckRuns.runNumber))
        .limit(1);

      if (!latestRun) {
        throw new NotFoundError("Nenhuma execução encontrada para esta verificação.");
      }

      // Impedir revisão retroativa de run antigo depois que uma execução mais recente já existe
      if (input.runNumber < latestRun.runNumber) {
        throw new ConflictError(
          `Revisão retroativa não permitida. Apenas a execução mais recente (#${latestRun.runNumber}) pode receber parecer.`
        );
      }

      if (input.runNumber > latestRun.runNumber) {
        throw new NotFoundError(`Execução nº ${input.runNumber} não encontrada.`);
      }

      // Validações estritas sobre o run alvo (latestRun)
      if (latestRun.status === "running") {
        throw new ConflictError("Não é possível emitir parecer para uma execução em andamento.");
      }

      if (latestRun.status === "failed") {
        throw new ConflictError("Execuções com status 'failed' não podem receber conclusão humana.");
      }

      if (latestRun.status !== "completed") {
        throw new ConflictError("Apenas execuções com status 'completed' podem receber conclusão humana.");
      }

      // Impedir segunda conclusão sobrescrevendo uma conclusão já registrada no mesmo run
      if (latestRun.conclusion !== null) {
        throw new ConflictError(
          `A execução nº ${latestRun.runNumber} já possui conclusão registrada (${latestRun.conclusion}). Não é permitido sobrescrever o histórico.`
        );
      }

      const now = new Date();

      // 3. Grava o parecer exclusivamente no run específico (run.status permanece 'completed')
      await tx
        .update(conflictCheckRuns)
        .set({
          conclusion: input.conclusion,
          conclusionNotes: input.notes,
          reviewedBy: actorId,
          reviewedAt: now,
        })
        .where(
          and(
            eq(conflictCheckRuns.id, latestRun.id),
            eq(conflictCheckRuns.status, "completed"),
            sql`${conflictCheckRuns.conclusion} IS NULL`
          )
        );

      // 4. O conflict_check transiciona para 'reviewed' (workflow funcional); incrementa versão
      const updateResult = await tx
        .update(conflictChecks)
        .set({
          status: "reviewed",
          version: checkRow.version + 1,
          updatedAt: now,
        })
        .where(
          and(
            eq(conflictChecks.id, id),
            eq(conflictChecks.version, checkRow.version)
          )
        );

      if (updateResult.rowCount === 0) {
        throw new ConflictError("Conflito de concorrência ao atualizar a verificação.");
      }

      // 5. Auditoria da conclusão
      await tx.insert(auditEvents).values({
        entityType: "conflict_check",
        entityId: id,
        action: "conflict_check.reviewed",
        actorId,
        correlationId,
        affectedFields: ["status", "runNumber", "conclusion"],
        metadata: {
          runNumber: input.runNumber,
          conclusion: input.conclusion,
        },
      });

      const updated = await this.findById(id);
      if (!updated) {
        throw new DomainError("Falha ao recuperar verificação após revisão.");
      }
      return updated;
    });
  }

  async cancel(
    id: string,
    reason: string,
    actorId: string,
    correlationId: string
  ): Promise<ConflictCheck> {
    const db = getDb();

    return await db.transaction(async (tx) => {
      const [checkRow] = await tx
        .select()
        .from(conflictChecks)
        .where(eq(conflictChecks.id, id))
        .limit(1);

      if (!checkRow) {
        throw new NotFoundError("Verificação de conflito não encontrada.");
      }

      if (checkRow.status === "cancelled") {
        throw new ConflictError("Esta verificação já se encontra cancelada.");
      }

      if (checkRow.status === "executing") {
        throw new ConflictError("Não é possível cancelar uma verificação enquanto houver execução em andamento.");
      }

      const now = new Date();

      const updateResult = await tx
        .update(conflictChecks)
        .set({
          status: "cancelled",
          cancelledBy: actorId,
          cancelledAt: now,
          cancelReason: reason,
          version: checkRow.version + 1,
          updatedAt: now,
        })
        .where(
          and(
            eq(conflictChecks.id, id),
            eq(conflictChecks.version, checkRow.version)
          )
        );

      if (updateResult.rowCount === 0) {
        throw new ConflictError("Conflito de concorrência ao cancelar a verificação.");
      }

      await tx.insert(auditEvents).values({
        entityType: "conflict_check",
        entityId: id,
        action: "conflict_check.cancelled",
        actorId,
        correlationId,
        affectedFields: ["status", "cancelReason"],
        metadata: {
          reasonLength: reason.length,
        },
      });

      const updated = await this.findById(id);
      if (!updated) {
        throw new DomainError("Falha ao recuperar verificação cancelada.");
      }
      return updated;
    });
  }
}
