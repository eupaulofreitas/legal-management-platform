import { eq, and, or, isNull, isNotNull, ilike, desc, count, sql } from "drizzle-orm";
import { getDb } from "../database/client";
import {
  legalCases,
  caseClients,
  caseParties,
} from "../database/schema/legal-cases";
import { clients } from "../database/schema/clients";
import { auditEvents } from "../database/schema/audit";
import {
  normalizeDigits,
  normalizeSearchName,
  normalizeProcessNumber,
} from "@/domain/validation/document-validators";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/domain/errors/domain-errors";
import type {
  LegalCase,
  CaseClient,
  CaseParty,
  CaseType,
  CaseStatus,
  CasePartySide,
  CaseNumberingSystem,
  CaseJurisdictionLevel,
  CaseAdministrativeSphere,
  CaseAccessClassification,
  CaseSource,
} from "@/domain/entities/legal-case";
import type {
  LegalCaseRepositoryPort,
  ListCasesResult,
} from "@/application/ports/legal-case-repository.port";
import type {
  CreateCaseInput,
  PatchCaseInput,
  AddCaseClientInput,
  PatchCaseClientInput,
  RemoveCaseClientInput,
  RestoreCaseClientInput,
  AddCasePartyInput,
  PatchCasePartyInput,
  RemoveCasePartyInput,
  RestoreCasePartyInput,
  ListCasesQuery,
} from "@/domain/validation/case-schemas";

function handleDatabaseError(error: unknown): never {
  const pgError = error as { code?: string; detail?: string; constraint?: string } | null | undefined;

  if (pgError?.code === "23505") {
    const constraint = String(pgError?.constraint ?? "");
    const detail = String(pgError?.detail ?? "");

    if (constraint.includes("cnj_unique") || detail.includes("normalized_process_number")) {
      throw new ConflictError("Já existe um processo cadastrado com este número CNJ.");
    }
    if (constraint.includes("case_clients_active_unique_idx") || constraint.includes("case_clients_case_client_uniq")) {
      throw new ConflictError("Este cliente já está vinculado ativamente a este processo.");
    }
    if (constraint.includes("case_clients_active_primary_idx") || constraint.includes("case_clients_primary_idx")) {
      throw new ConflictError("O processo já possui um cliente principal ativo definido.");
    }
    if (constraint.includes("case_parties_active_client_unique_idx")) {
      throw new ConflictError("Este cliente já figura como parte ativa nesta demanda.");
    }
    if (constraint.includes("case_parties_active_doc_unique_idx")) {
      throw new ConflictError("Já existe uma parte ativa cadastrada com este documento neste processo.");
    }

    throw new ConflictError("Conflito de unicidade no cadastro do processo ou de suas partes.");
  }

  if (pgError?.code === "23503") {
    const detail = String(pgError?.detail ?? "");
    if (detail.includes("client_id")) {
      throw new NotFoundError("O cliente informado não existe no sistema.");
    }
    if (detail.includes("case_id")) {
      throw new NotFoundError("O processo informado não existe no sistema.");
    }
    throw new ValidationError("Violação de chave estrangeira com registro associado.");
  }

  throw error;
}

export class DrizzleLegalCaseRepository implements LegalCaseRepositoryPort {
  async create(
    input: CreateCaseInput,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // 1. Valida existência do cliente principal (mesmo que arquivado organizacionalmente)
        const [clientExists] = await tx
          .select({ id: clients.id, name: clients.name, companyName: clients.companyName })
          .from(clients)
          .where(eq(clients.id, input.clientId))
          .limit(1);

        if (!clientExists) {
          throw new NotFoundError("Cliente principal informado não foi encontrado.");
        }

        // 2. Normalização de número de processo
        let normalizedProcNumber: string | null = null;
        if (input.processNumber) {
          normalizedProcNumber =
            input.numberingSystem === "cnj"
              ? normalizeDigits(input.processNumber)
              : normalizeProcessNumber(input.processNumber);
        }

        // 3. Atribuição de responsável (se informado usa, ou assume o actorId autenticado)
        const responsibleUserId = input.responsibleUserId || actorId;

        // 4. Inserção do aggregate root legal_cases
        const [newCase] = await tx
          .insert(legalCases)
          .values({
            caseType: input.caseType,
            status: input.status,
            phase: input.phase ?? null,
            legalArea: input.legalArea.trim().toLowerCase(),
            title: input.title.trim(),
            summary: input.summary?.trim() ?? null,
            caseClass: input.caseClass?.trim() ?? null,
            matterSubject: input.matterSubject?.trim() ?? null,
            numberingSystem: input.numberingSystem ?? null,
            processNumber: input.processNumber?.trim() ?? null,
            normalizedProcessNumber: normalizedProcNumber,
            authorityName: input.authorityName?.trim() ?? null,
            authorityUnit: input.authorityUnit?.trim() ?? null,
            district: input.district?.trim() ?? null,
            state: input.state ?? null,
            city: input.city?.trim() ?? null,
            jurisdictionLevel: input.jurisdictionLevel ?? null,
            administrativeSphere: input.administrativeSphere ?? null,
            caseValue: input.caseValue ? String(input.caseValue) : null,
            currency: input.currency || "BRL",
            courtSecrecy: input.courtSecrecy ?? false,
            accessClassification: input.accessClassification || "standard",
            responsibleUserId,
            source: "manual", // fixado server-side
            openedAt: input.openedAt,
            filedAt: input.filedAt ?? null,
            closedAt: input.closedAt ?? null,
            version: 1,
          })
          .returning();

        if (!newCase) {
          throw new ValidationError("Falha ao persistir o caso jurídico.");
        }

        // 5. Inserção do cliente principal (case_clients)
        await tx.insert(caseClients).values({
          caseId: newCase.id,
          clientId: input.clientId,
          role: input.clientRole || "represented",
          isPrimary: true,
        });

        // 6. Inserção de partes iniciais se fornecidas
        if (input.parties && input.parties.length > 0) {
          for (const party of input.parties) {
            let docNum: string | null = null;
            let docType: "cpf" | "cnpj" | null = null;

            if (party.clientId) {
              // Parte vinculada a cliente: documentos devem ser estritamente NULL
              docNum = null;
              docType = null;
            } else if (party.document && party.documentType) {
              docNum = normalizeDigits(party.document);
              docType = party.documentType;
            }

            await tx.insert(caseParties).values({
              caseId: newCase.id,
              clientId: party.clientId ?? null,
              side: party.side,
              proceduralRole: party.proceduralRole.trim(),
              personType: party.personType,
              displayName: party.displayName.trim(),
              normalizedName: normalizeSearchName(party.displayName),
              documentType: docType,
              document: docNum,
              notes: party.notes?.trim() ?? null,
            });
          }
        }

        // 7. Registro de auditoria
        await tx.insert(auditEvents).values({
          actorId,
          action: "case.created",
          entityType: "legal_case",
          entityId: newCase.id,
          correlationId,
          affectedFields: [
            "caseType",
            "status",
            "legalArea",
            "title",
            "clientId",
            "currency",
          ],
          metadata: {
            caseType: newCase.caseType,
            numberingSystem: newCase.numberingSystem,
          },
        });

        // 8. Retorna o caso completo com coleções associadas
        const fullCase = await this.findById(newCase.id);
        return fullCase!;
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async findById(id: string): Promise<LegalCase | null> {
    const db = getDb();

    const [caseRow] = await db
      .select()
      .from(legalCases)
      .where(eq(legalCases.id, id))
      .limit(1);

    if (!caseRow) return null;

    // Busca clientes vinculados (ativos e histórico de removidos)
    const clientRows = await db
      .select({
        id: caseClients.id,
        caseId: caseClients.caseId,
        clientId: caseClients.clientId,
        role: caseClients.role,
        isPrimary: caseClients.isPrimary,
        notes: caseClients.notes,
        removedAt: caseClients.removedAt,
        removedBy: caseClients.removedBy,
        removalReason: caseClients.removalReason,
        createdAt: caseClients.createdAt,
        updatedAt: caseClients.updatedAt,
        clientName: sql<string>`COALESCE(${clients.name}, ${clients.companyName})`,
        clientPersonType: clients.personType,
        clientDocument: sql<string | null>`COALESCE(${clients.cpf}, ${clients.cnpj})`,
      })
      .from(caseClients)
      .leftJoin(clients, eq(caseClients.clientId, clients.id))
      .where(eq(caseClients.caseId, id))
      .orderBy(
        sql`${caseClients.removedAt} ASC NULLS FIRST`,
        desc(caseClients.isPrimary),
        caseClients.createdAt
      );

    // Busca partes da lide
    const partyRows = await db
      .select({
        id: caseParties.id,
        caseId: caseParties.caseId,
        clientId: caseParties.clientId,
        side: caseParties.side,
        proceduralRole: caseParties.proceduralRole,
        personType: caseParties.personType,
        displayName: caseParties.displayName,
        normalizedName: caseParties.normalizedName,
        documentType: caseParties.documentType,
        document: caseParties.document,
        notes: caseParties.notes,
        removedAt: caseParties.removedAt,
        removedBy: caseParties.removedBy,
        removalReason: caseParties.removalReason,
        createdAt: caseParties.createdAt,
        updatedAt: caseParties.updatedAt,
      })
      .from(caseParties)
      .where(eq(caseParties.caseId, id))
      .orderBy(sql`${caseParties.removedAt} ASC NULLS FIRST`, caseParties.createdAt);

    return {
      id: caseRow.id,
      caseType: caseRow.caseType as CaseType,
      status: caseRow.status as CaseStatus,
      phase: caseRow.phase ?? null,
      legalArea: caseRow.legalArea,
      title: caseRow.title,
      summary: caseRow.summary,
      caseClass: caseRow.caseClass,
      matterSubject: caseRow.matterSubject,
      numberingSystem: caseRow.numberingSystem as CaseNumberingSystem | null,
      processNumber: caseRow.processNumber,
      normalizedProcessNumber: caseRow.normalizedProcessNumber,
      authorityName: caseRow.authorityName,
      authorityUnit: caseRow.authorityUnit,
      district: caseRow.district,
      state: caseRow.state,
      city: caseRow.city,
      jurisdictionLevel: caseRow.jurisdictionLevel as CaseJurisdictionLevel | null,
      administrativeSphere: caseRow.administrativeSphere as CaseAdministrativeSphere | null,
      caseValue: caseRow.caseValue ? String(caseRow.caseValue) : null,
      currency: caseRow.currency,
      courtSecrecy: caseRow.courtSecrecy,
      accessClassification: caseRow.accessClassification as CaseAccessClassification,
      responsibleUserId: caseRow.responsibleUserId,
      source: caseRow.source as CaseSource,
      openedAt: caseRow.openedAt,
      filedAt: caseRow.filedAt,
      closedAt: caseRow.closedAt,
      archivedAt: caseRow.archivedAt,
      archivedBy: caseRow.archivedBy,
      archiveReason: caseRow.archiveReason,
      version: caseRow.version,
      createdAt: caseRow.createdAt,
      updatedAt: caseRow.updatedAt,
      clients: clientRows.map((c) => ({
        id: c.id,
        caseId: c.caseId,
        clientId: c.clientId,
        role: c.role,
        isPrimary: c.isPrimary,
        notes: c.notes,
        removedAt: c.removedAt,
        removedBy: c.removedBy,
        removalReason: c.removalReason,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        clientName: c.clientName,
        clientPersonType: c.clientPersonType as "individual" | "legal_entity" | null,
        clientDocument: c.clientDocument,
      })),
      parties: partyRows.map((p) => ({
        id: p.id,
        caseId: p.caseId,
        clientId: p.clientId,
        side: p.side as CasePartySide,
        proceduralRole: p.proceduralRole,
        personType: p.personType as "individual" | "legal_entity",
        displayName: p.displayName,
        normalizedName: p.normalizedName,
        documentType: p.documentType as "cpf" | "cnpj" | null,
        document: p.document,
        notes: p.notes,
        removedAt: p.removedAt,
        removedBy: p.removedBy,
        removalReason: p.removalReason,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
    };
  }

  async list(query: ListCasesQuery): Promise<ListCasesResult> {
    const db = getDb();
    const conditions = [];

    // Filtro por arquivamento
    if (query.archived === false) {
      conditions.push(isNull(legalCases.archivedAt));
    } else if (query.archived === true) {
      conditions.push(isNotNull(legalCases.archivedAt));
    }

    // Filtros de status, tipo e área
    if (query.status) {
      conditions.push(eq(legalCases.status, query.status));
    }
    if (query.type) {
      conditions.push(eq(legalCases.caseType, query.type));
    }
    if (query.legalArea) {
      conditions.push(eq(legalCases.legalArea, query.legalArea.trim().toLowerCase()));
    }
    if (query.responsibleUserId) {
      conditions.push(eq(legalCases.responsibleUserId, query.responsibleUserId));
    }

    // Filtro por cliente
    if (query.clientId) {
      conditions.push(
        sql`EXISTS (
          SELECT 1 FROM ${caseClients}
          WHERE ${caseClients.caseId} = ${legalCases.id}
          AND ${caseClients.clientId} = ${query.clientId}
          AND ${caseClients.removedAt} IS NULL
        )`
      );
    }

    // Busca textual ampla
    if (query.search) {
      const searchTerm = `%${query.search.trim()}%`;
      const searchNormalized = `%${normalizeSearchName(query.search)}%`;
      const searchDigits = normalizeDigits(query.search);

      const searchConditions = [
        ilike(legalCases.title, searchTerm),
        ilike(legalCases.processNumber, searchTerm),
        ilike(legalCases.authorityName, searchTerm),
        ilike(legalCases.authorityUnit, searchTerm),
      ];

      if (searchDigits.length >= 3) {
        searchConditions.push(ilike(legalCases.normalizedProcessNumber, `%${searchDigits}%`));
      }

      conditions.push(
        or(
          ...searchConditions,
          sql`EXISTS (
            SELECT 1 FROM ${caseParties}
            WHERE ${caseParties.caseId} = ${legalCases.id}
            AND (${caseParties.displayName} ILIKE ${searchTerm} OR ${caseParties.normalizedName} ILIKE ${searchNormalized})
          )`
        )
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Contagem total
    const countRows = await db
      .select({ totalCount: count() })
      .from(legalCases)
      .where(whereClause);

    const total = countRows[0] ? Number(countRows[0].totalCount) : 0;
    const offset = (query.page - 1) * query.limit;

    // Consulta paginada com ordenação determinística
    const rows = await db
      .select()
      .from(legalCases)
      .where(whereClause)
      .orderBy(desc(legalCases.createdAt), legalCases.id)
      .limit(query.limit)
      .offset(offset);

    // Enriquecimento leve com o cliente principal
    const items: LegalCase[] = await Promise.all(
      rows.map(async (row) => {
        const primaryClientRows = await db
          .select({
            id: caseClients.id,
            clientId: caseClients.clientId,
            clientName: sql<string>`COALESCE(${clients.name}, ${clients.companyName})`,
          })
          .from(caseClients)
          .leftJoin(clients, eq(caseClients.clientId, clients.id))
          .where(and(eq(caseClients.caseId, row.id), eq(caseClients.isPrimary, true), isNull(caseClients.removedAt)))
          .limit(1);

        const primary = primaryClientRows[0];

        return {
          id: row.id,
          caseType: row.caseType as CaseType,
          status: row.status as CaseStatus,
          phase: row.phase ?? null,
          legalArea: row.legalArea,
          title: row.title,
          summary: row.summary,
          caseClass: row.caseClass,
          matterSubject: row.matterSubject,
          numberingSystem: row.numberingSystem as CaseNumberingSystem | null,
          processNumber: row.processNumber,
          normalizedProcessNumber: row.normalizedProcessNumber,
          authorityName: row.authorityName,
          authorityUnit: row.authorityUnit,
          district: row.district,
          state: row.state,
          city: row.city,
          jurisdictionLevel: row.jurisdictionLevel as CaseJurisdictionLevel | null,
          administrativeSphere: row.administrativeSphere as CaseAdministrativeSphere | null,
          caseValue: row.caseValue ? String(row.caseValue) : null,
          currency: row.currency,
          courtSecrecy: row.courtSecrecy,
          accessClassification: row.accessClassification as CaseAccessClassification,
          responsibleUserId: row.responsibleUserId,
          source: row.source as CaseSource,
          openedAt: row.openedAt,
          filedAt: row.filedAt,
          closedAt: row.closedAt,
          archivedAt: row.archivedAt,
          archivedBy: row.archivedBy,
          archiveReason: row.archiveReason,
          version: row.version,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
          clients: primary
            ? [
                {
                  id: primary.id,
                  caseId: row.id,
                  clientId: primary.clientId,
                  role: "represented",
                  isPrimary: true,
                  clientName: primary.clientName,
                  createdAt: row.createdAt,
                  updatedAt: row.updatedAt,
                },
              ]
            : [],
        };
      })
    );

    return { items, total };
  }

  async patch(
    id: string,
    input: PatchCaseInput,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(legalCases)
          .where(eq(legalCases.id, id))
          .limit(1);

        if (!current) {
          throw new NotFoundError(`Processo com ID ${id} não encontrado.`);
        }

        if (current.version !== input.version) {
          throw new ConflictError(
            "O caso foi modificado por outro operador. Atualize a página e tente novamente."
          );
        }

        const updateValues: Partial<typeof legalCases.$inferInsert> = {
          version: current.version + 1,
          updatedAt: new Date(),
        };
        const affectedFields: string[] = [];

        if (input.title !== undefined) {
          updateValues.title = input.title.trim();
          affectedFields.push("title");
        }
        if (input.summary !== undefined) {
          updateValues.summary = input.summary?.trim() ?? null;
          affectedFields.push("summary");
        }
        if (input.status !== undefined) {
          if (current.status === "closed" && input.status !== "closed") {
            const activeClients = await tx
              .select({ id: caseClients.id, isPrimary: caseClients.isPrimary })
              .from(caseClients)
              .where(and(eq(caseClients.caseId, id), isNull(caseClients.removedAt)));

            if (activeClients.length === 0) {
              throw new ValidationError(
                "Casos em triagem, ativos ou suspensos devem possuir ao menos um cliente vinculado ativamente."
              );
            }

            const primaryCount = activeClients.filter((c) => c.isPrimary).length;
            if (primaryCount !== 1) {
              throw new ValidationError(
                "Casos em triagem, ativos ou suspensos devem possuir exatamente um cliente principal ativo."
              );
            }
          }
          updateValues.status = input.status;
          affectedFields.push("status");
        }
        if (input.phase !== undefined) {
          updateValues.phase = input.phase?.trim() ?? null;
          affectedFields.push("phase");
        }
        if (input.legalArea !== undefined) {
          updateValues.legalArea = input.legalArea.trim().toLowerCase();
          affectedFields.push("legalArea");
        }
        if (input.caseClass !== undefined) {
          updateValues.caseClass = input.caseClass?.trim() ?? null;
          affectedFields.push("caseClass");
        }
        if (input.matterSubject !== undefined) {
          updateValues.matterSubject = input.matterSubject?.trim() ?? null;
          affectedFields.push("matterSubject");
        }

        if (input.numberingSystem !== undefined) {
          updateValues.numberingSystem = input.numberingSystem;
          affectedFields.push("numberingSystem");
        }
        if (input.processNumber !== undefined) {
          updateValues.processNumber = input.processNumber?.trim() ?? null;
          affectedFields.push("processNumber");

          const numSys = input.numberingSystem ?? current.numberingSystem;
          if (input.processNumber) {
            updateValues.normalizedProcessNumber =
              numSys === "cnj"
                ? normalizeDigits(input.processNumber)
                : normalizeProcessNumber(input.processNumber);
          } else {
            updateValues.normalizedProcessNumber = null;
          }
        }

        if (input.authorityName !== undefined) {
          updateValues.authorityName = input.authorityName?.trim() ?? null;
          affectedFields.push("authorityName");
        }
        if (input.authorityUnit !== undefined) {
          updateValues.authorityUnit = input.authorityUnit?.trim() ?? null;
          affectedFields.push("authorityUnit");
        }
        if (input.district !== undefined) {
          updateValues.district = input.district?.trim() ?? null;
          affectedFields.push("district");
        }
        if (input.state !== undefined) {
          updateValues.state = input.state;
          affectedFields.push("state");
        }
        if (input.city !== undefined) {
          updateValues.city = input.city?.trim() ?? null;
          affectedFields.push("city");
        }
        if (input.jurisdictionLevel !== undefined) {
          updateValues.jurisdictionLevel = input.jurisdictionLevel;
          affectedFields.push("jurisdictionLevel");
        }
        if (input.administrativeSphere !== undefined) {
          updateValues.administrativeSphere = input.administrativeSphere;
          affectedFields.push("administrativeSphere");
        }

        if (input.caseValue !== undefined) {
          updateValues.caseValue = input.caseValue ? String(input.caseValue) : null;
          affectedFields.push("caseValue");
        }
        if (input.currency !== undefined) {
          updateValues.currency = input.currency;
          affectedFields.push("currency");
        }
        if (input.courtSecrecy !== undefined) {
          updateValues.courtSecrecy = input.courtSecrecy;
          affectedFields.push("courtSecrecy");
        }
        if (input.accessClassification !== undefined) {
          updateValues.accessClassification = input.accessClassification;
          affectedFields.push("accessClassification");
        }
        if (input.responsibleUserId !== undefined) {
          updateValues.responsibleUserId = input.responsibleUserId;
          affectedFields.push("responsibleUserId");
        }

        if (input.openedAt !== undefined) {
          updateValues.openedAt = input.openedAt;
          affectedFields.push("openedAt");
        }
        if (input.filedAt !== undefined) {
          updateValues.filedAt = input.filedAt;
          affectedFields.push("filedAt");
        }
        if (input.closedAt !== undefined) {
          updateValues.closedAt = input.closedAt;
          affectedFields.push("closedAt");
        }

        const [updatedRow] = await tx
          .update(legalCases)
          .set(updateValues)
          .where(and(eq(legalCases.id, id), eq(legalCases.version, input.version)))
          .returning();

        if (!updatedRow) {
          throw new ConflictError(
            "Falha ao atualizar o processo por concorrência de versões."
          );
        }

        // Auditoria
        await tx.insert(auditEvents).values({
          actorId,
          action: "case.updated",
          entityType: "legal_case",
          entityId: id,
          correlationId,
          affectedFields,
          metadata: {
            previousVersion: current.version,
            newVersion: updatedRow.version,
          },
        });

        const fullCase = await this.findById(id);
        return fullCase!;
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async archive(
    id: string,
    reason: string,
    version: number,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(legalCases)
          .where(eq(legalCases.id, id))
          .limit(1);

        if (!current) {
          throw new NotFoundError(`Processo com ID ${id} não encontrado.`);
        }

        if (current.archivedAt) {
          throw new ConflictError("O processo já se encontra arquivado.");
        }

        if (current.version !== version) {
          throw new ConflictError("Versão do processo desatualizada.");
        }

        const [updatedRow] = await tx
          .update(legalCases)
          .set({
            archivedAt: new Date(),
            archivedBy: actorId,
            archiveReason: reason,
            version: current.version + 1,
            updatedAt: new Date(),
          })
          .where(and(eq(legalCases.id, id), eq(legalCases.version, current.version)))
          .returning();

        if (!updatedRow) {
          throw new ConflictError("Conflito concorrente ao arquivar o processo.");
        }

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.archived",
          entityType: "legal_case",
          entityId: id,
          correlationId,
          affectedFields: ["archivedAt", "archivedBy", "archiveReason"],
          metadata: { reason },
        });

        const fullCase = await this.findById(id);
        return fullCase!;
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async restore(
    id: string,
    version: number,
    actorId: string,
    correlationId: string
  ): Promise<LegalCase> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(legalCases)
          .where(eq(legalCases.id, id))
          .limit(1);

        if (!current) {
          throw new NotFoundError(`Processo com ID ${id} não encontrado.`);
        }

        if (!current.archivedAt) {
          throw new ConflictError("O processo não está arquivado.");
        }

        if (current.version !== version) {
          throw new ConflictError("Versão do processo desatualizada.");
        }

        const [updatedRow] = await tx
          .update(legalCases)
          .set({
            archivedAt: null,
            archivedBy: null,
            archiveReason: null,
            version: current.version + 1,
            updatedAt: new Date(),
          })
          .where(and(eq(legalCases.id, id), eq(legalCases.version, current.version)))
          .returning();

        if (!updatedRow) {
          throw new ConflictError("Conflito concorrente ao restaurar o processo.");
        }

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.restored",
          entityType: "legal_case",
          entityId: id,
          correlationId,
          affectedFields: ["archivedAt", "archivedBy", "archiveReason"],
          metadata: {},
        });

        const fullCase = await this.findById(id);
        return fullCase!;
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async addClient(
    caseId: string,
    input: AddCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz (optimistic locking)
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao vincular cliente (expectedVersion incompatível).");
        }

        // Valida cliente existente
        const [clientRow] = await tx
          .select({ id: clients.id, name: clients.name, companyName: clients.companyName })
          .from(clients)
          .where(eq(clients.id, input.clientId))
          .limit(1);

        if (!clientRow) throw new NotFoundError("Cliente não encontrado.");

        // Se estiver marcando como principal, desmarca o anterior atômica e simultaneamente
        if (input.isPrimary) {
          await tx
            .update(caseClients)
            .set({ isPrimary: false, updatedAt: new Date() })
            .where(
              and(
                eq(caseClients.caseId, caseId),
                eq(caseClients.isPrimary, true),
                isNull(caseClients.removedAt)
              )
            );
        }

        const [createdRel] = await tx
          .insert(caseClients)
          .values({
            caseId,
            clientId: input.clientId,
            role: input.role,
            isPrimary: input.isPrimary,
            notes: input.notes?.trim() ?? null,
          })
          .returning();

        // Auditoria
        await tx.insert(auditEvents).values({
          actorId,
          action: "case.client_added",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["clients", "version"],
          metadata: { clientId: input.clientId, isPrimary: input.isPrimary },
        });

        return {
          id: createdRel!.id,
          caseId: createdRel!.caseId,
          clientId: createdRel!.clientId,
          role: createdRel!.role,
          isPrimary: createdRel!.isPrimary,
          notes: createdRel!.notes,
          removedAt: createdRel!.removedAt,
          removedBy: createdRel!.removedBy,
          removalReason: createdRel!.removalReason,
          createdAt: createdRel!.createdAt,
          updatedAt: createdRel!.updatedAt,
          clientName: clientRow.name || clientRow.companyName,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async patchClient(
    caseId: string,
    relationId: string,
    input: PatchCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao atualizar cliente (expectedVersion incompatível).");
        }

        const [currentRel] = await tx
          .select()
          .from(caseClients)
          .where(
            and(
              eq(caseClients.id, relationId),
              eq(caseClients.caseId, caseId),
              isNull(caseClients.removedAt)
            )
          )
          .limit(1);

        if (!currentRel) {
          throw new NotFoundError("Vínculo de cliente não encontrado ou já removido.");
        }

        // Invariante de cliente principal
        if (input.isPrimary === false && currentRel.isPrimary && caseRow.status !== "closed") {
          throw new ValidationError(
            "Não é permitido remover o status de cliente principal de um caso não encerrado sem substituição. Promova outro cliente para principal."
          );
        }

        // Promoção de cliente principal
        if (input.isPrimary === true) {
          await tx
            .update(caseClients)
            .set({ isPrimary: false, updatedAt: new Date() })
            .where(
              and(
                eq(caseClients.caseId, caseId),
                eq(caseClients.isPrimary, true),
                isNull(caseClients.removedAt)
              )
            );
        }

        const updateData: Partial<typeof caseClients.$inferInsert> = { updatedAt: new Date() };
        if (input.role !== undefined) updateData.role = input.role;
        if (input.isPrimary !== undefined) updateData.isPrimary = input.isPrimary;
        if (input.notes !== undefined) updateData.notes = input.notes?.trim() ?? null;

        const [updatedRel] = await tx
          .update(caseClients)
          .set(updateData)
          .where(eq(caseClients.id, relationId))
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: input.isPrimary ? "case.client_primary_promoted" : "case.client_updated",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["clients", "version"],
          metadata: { relationId, isPrimary: input.isPrimary },
        });

        return {
          id: updatedRel!.id,
          caseId: updatedRel!.caseId,
          clientId: updatedRel!.clientId,
          role: updatedRel!.role,
          isPrimary: updatedRel!.isPrimary,
          notes: updatedRel!.notes,
          removedAt: updatedRel!.removedAt,
          removedBy: updatedRel!.removedBy,
          removalReason: updatedRel!.removalReason,
          createdAt: updatedRel!.createdAt,
          updatedAt: updatedRel!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async removeClient(
    caseId: string,
    relationId: string,
    input: RemoveCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao remover cliente (expectedVersion incompatível).");
        }

        const [rel] = await tx
          .select()
          .from(caseClients)
          .where(
            and(
              eq(caseClients.id, relationId),
              eq(caseClients.caseId, caseId),
              isNull(caseClients.removedAt)
            )
          )
          .limit(1);

        if (!rel) {
          throw new NotFoundError("Vínculo de cliente não encontrado ou já removido.");
        }

        // Invariantes de cliente principal e contagem mínima
        if (caseRow.status !== "closed") {
          const countRows = await tx
            .select({ totalActive: count() })
            .from(caseClients)
            .where(and(eq(caseClients.caseId, caseId), isNull(caseClients.removedAt)));

          const totalActive = countRows[0] ? Number(countRows[0].totalActive) : 0;

          if (totalActive <= 1) {
            throw new ValidationError("Casos em triagem, ativos ou suspensos não podem ficar sem clientes vinculados.");
          }

          if (rel.isPrimary) {
            throw new ValidationError("Não é permitido remover o cliente principal de um caso não encerrado sem antes promover outro cliente.");
          }
        }

        // Soft removal
        const [removedRel] = await tx
          .update(caseClients)
          .set({
            removedAt: new Date(),
            removedBy: actorId,
            removalReason: input.reason.trim(),
            updatedAt: new Date(),
          })
          .where(eq(caseClients.id, relationId))
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.client_removed",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["clients", "version"],
          metadata: { relationId, reason: input.reason },
        });

        return {
          id: removedRel!.id,
          caseId: removedRel!.caseId,
          clientId: removedRel!.clientId,
          role: removedRel!.role,
          isPrimary: removedRel!.isPrimary,
          notes: removedRel!.notes,
          removedAt: removedRel!.removedAt,
          removedBy: removedRel!.removedBy,
          removalReason: removedRel!.removalReason,
          createdAt: removedRel!.createdAt,
          updatedAt: removedRel!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async restoreClient(
    caseId: string,
    relationId: string,
    input: RestoreCaseClientInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseClient> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao restaurar cliente (expectedVersion incompatível).");
        }

        const [rel] = await tx
          .select()
          .from(caseClients)
          .where(
            and(
              eq(caseClients.id, relationId),
              eq(caseClients.caseId, caseId),
              isNotNull(caseClients.removedAt)
            )
          )
          .limit(1);

        if (!rel) {
          throw new NotFoundError("Vínculo de cliente não encontrado ou não se encontra removido.");
        }

        // 1. Verificar se já existe relação ativa do mesmo client no caso
        const [activeSameClient] = await tx
          .select({ id: caseClients.id })
          .from(caseClients)
          .where(
            and(
              eq(caseClients.caseId, caseId),
              eq(caseClients.clientId, rel.clientId),
              isNull(caseClients.removedAt)
            )
          )
          .limit(1);

        if (activeSameClient) {
          throw new ConflictError(
            "Já existe um vínculo ativo deste cliente neste processo. Não é possível restaurar relação anterior enquanto houver relação ativa.",
            "ACTIVE_CLIENT_RELATION_EXISTS"
          );
        }

        // 2. Se a relação histórica possui is_primary = true, verificar se já existe outro cliente principal ativo
        if (rel.isPrimary) {
          const [activePrimary] = await tx
            .select({ id: caseClients.id })
            .from(caseClients)
            .where(
              and(
                eq(caseClients.caseId, caseId),
                eq(caseClients.isPrimary, true),
                isNull(caseClients.removedAt)
              )
            )
            .limit(1);

          if (activePrimary) {
            throw new ConflictError(
              "O processo já possui um cliente principal ativo. Não é possível restaurar relação histórica com status de cliente principal sem antes desmarcar o atual.",
              "PRIMARY_CLIENT_CONFLICT"
            );
          }
        }

        // 3. NÃO modificar silenciosamente is_primary do registro histórico
        const [restoredRel] = await tx
          .update(caseClients)
          .set({
            removedAt: null,
            removedBy: null,
            removalReason: null,
            updatedAt: new Date(),
          })
          .where(eq(caseClients.id, relationId))
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.client_restored",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["clients", "version"],
          metadata: { relationId },
        });

        return {
          id: restoredRel!.id,
          caseId: restoredRel!.caseId,
          clientId: restoredRel!.clientId,
          role: restoredRel!.role,
          isPrimary: restoredRel!.isPrimary,
          notes: restoredRel!.notes,
          removedAt: restoredRel!.removedAt,
          removedBy: restoredRel!.removedBy,
          removalReason: restoredRel!.removalReason,
          createdAt: restoredRel!.createdAt,
          updatedAt: restoredRel!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async addParty(
    caseId: string,
    input: AddCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao adicionar parte (expectedVersion incompatível).");
        }

        let personType: "individual" | "legal_entity";
        let displayName: string;
        let docNum: string | null = null;
        let docType: "cpf" | "cnpj" | null = null;

        if (input.clientId) {
          const [clientRow] = await tx
            .select({
              id: clients.id,
              personType: clients.personType,
              name: clients.name,
              companyName: clients.companyName,
            })
            .from(clients)
            .where(eq(clients.id, input.clientId))
            .limit(1);

          if (!clientRow) throw new NotFoundError("Cliente vinculado não encontrado.");

          personType = clientRow.personType as "individual" | "legal_entity";
          displayName =
            input.displayName?.trim() ||
            (clientRow.personType === "individual" ? clientRow.name! : clientRow.companyName!);
          docNum = null;
          docType = null;

          // Verifica se já existe parte ativa vinculada ao mesmo cliente com o mesmo polo e papel
          const [existingActive] = await tx
            .select({ id: caseParties.id })
            .from(caseParties)
            .where(
              and(
                eq(caseParties.caseId, caseId),
                eq(caseParties.clientId, input.clientId),
                eq(caseParties.side, input.side),
                eq(caseParties.proceduralRole, input.proceduralRole.trim()),
                isNull(caseParties.removedAt)
              )
            )
            .limit(1);

          if (existingActive) {
            throw new ConflictError(
              "Já existe uma parte ativa cadastrada para este cliente com o mesmo polo e papel processual.",
              "ACTIVE_PARTY_EXISTS"
            );
          }
        } else {
          personType = input.personType!;
          displayName = input.displayName.trim();
          if (input.document) {
            docNum = normalizeDigits(input.document);
            docType = personType === "individual" ? "cpf" : "cnpj";

            const [existingActive] = await tx
              .select({ id: caseParties.id })
              .from(caseParties)
              .where(
                and(
                  eq(caseParties.caseId, caseId),
                  eq(caseParties.documentType, docType),
                  eq(caseParties.document, docNum),
                  eq(caseParties.side, input.side),
                  eq(caseParties.proceduralRole, input.proceduralRole.trim()),
                  isNull(caseParties.removedAt)
                )
              )
              .limit(1);

            if (existingActive) {
              throw new ConflictError(
                "Já existe uma parte ativa cadastrada com este documento, polo e papel processual.",
                "ACTIVE_PARTY_EXISTS"
              );
            }
          }
        }

        const [createdParty] = await tx
          .insert(caseParties)
          .values({
            caseId,
            clientId: input.clientId ?? null,
            side: input.side,
            proceduralRole: input.proceduralRole.trim(),
            personType,
            displayName,
            normalizedName: normalizeSearchName(displayName),
            documentType: docType,
            document: docNum,
            notes: input.notes?.trim() ?? null,
          })
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.party_added",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["parties", "version"],
          metadata: { side: input.side, proceduralRole: input.proceduralRole },
        });

        return {
          id: createdParty!.id,
          caseId: createdParty!.caseId,
          clientId: createdParty!.clientId,
          side: createdParty!.side as CasePartySide,
          proceduralRole: createdParty!.proceduralRole,
          personType: createdParty!.personType as "individual" | "legal_entity",
          displayName: createdParty!.displayName,
          normalizedName: createdParty!.normalizedName,
          documentType: createdParty!.documentType as "cpf" | "cnpj" | null,
          document: createdParty!.document,
          notes: createdParty!.notes,
          removedAt: createdParty!.removedAt,
          removedBy: createdParty!.removedBy,
          removalReason: createdParty!.removalReason,
          createdAt: createdParty!.createdAt,
          updatedAt: createdParty!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async patchParty(
    caseId: string,
    partyId: string,
    input: PatchCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao atualizar parte (expectedVersion incompatível).");
        }

        const [currentParty] = await tx
          .select()
          .from(caseParties)
          .where(
            and(
              eq(caseParties.id, partyId),
              eq(caseParties.caseId, caseId),
              isNull(caseParties.removedAt)
            )
          )
          .limit(1);

        if (!currentParty) {
          throw new NotFoundError("Parte não encontrada ou já removida.");
        }

        const updateData: Partial<typeof caseParties.$inferInsert> = { updatedAt: new Date() };

        if (input.side !== undefined) updateData.side = input.side;
        if (input.proceduralRole !== undefined) updateData.proceduralRole = input.proceduralRole.trim();
        if (input.personType !== undefined) updateData.personType = input.personType;
        if (input.displayName !== undefined) {
          updateData.displayName = input.displayName.trim();
          updateData.normalizedName = normalizeSearchName(input.displayName);
        }

        // Se a parte for vinculada a um cliente, documentos são sempre NULL
        if (currentParty.clientId) {
          updateData.document = null;
          updateData.documentType = null;
        } else {
          if (input.document !== undefined) {
            updateData.document = input.document ? normalizeDigits(input.document) : null;
          }
          if (input.documentType !== undefined) {
            updateData.documentType = input.documentType;
          }
        }

        if (input.notes !== undefined) updateData.notes = input.notes?.trim() ?? null;

        const [updatedParty] = await tx
          .update(caseParties)
          .set(updateData)
          .where(eq(caseParties.id, partyId))
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.party_updated",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["parties", "version"],
          metadata: { partyId },
        });

        return {
          id: updatedParty!.id,
          caseId: updatedParty!.caseId,
          clientId: updatedParty!.clientId,
          side: updatedParty!.side as CasePartySide,
          proceduralRole: updatedParty!.proceduralRole,
          personType: updatedParty!.personType as "individual" | "legal_entity",
          displayName: updatedParty!.displayName,
          normalizedName: updatedParty!.normalizedName,
          documentType: updatedParty!.documentType as "cpf" | "cnpj" | null,
          document: updatedParty!.document,
          notes: updatedParty!.notes,
          removedAt: updatedParty!.removedAt,
          removedBy: updatedParty!.removedBy,
          removalReason: updatedParty!.removalReason,
          createdAt: updatedParty!.createdAt,
          updatedAt: updatedParty!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async removeParty(
    caseId: string,
    partyId: string,
    input: RemoveCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao remover parte (expectedVersion incompatível).");
        }

        const [party] = await tx
          .select()
          .from(caseParties)
          .where(
            and(
              eq(caseParties.id, partyId),
              eq(caseParties.caseId, caseId),
              isNull(caseParties.removedAt)
            )
          )
          .limit(1);

        if (!party) {
          throw new NotFoundError("Parte não encontrada ou já removida.");
        }

        // Soft removal
        const [removedParty] = await tx
          .update(caseParties)
          .set({
            removedAt: new Date(),
            removedBy: actorId,
            removalReason: input.reason.trim(),
            updatedAt: new Date(),
          })
          .where(eq(caseParties.id, partyId))
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.party_removed",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["parties", "version"],
          metadata: { partyId, reason: input.reason },
        });

        return {
          id: removedParty!.id,
          caseId: removedParty!.caseId,
          clientId: removedParty!.clientId,
          side: removedParty!.side as CasePartySide,
          proceduralRole: removedParty!.proceduralRole,
          personType: removedParty!.personType as "individual" | "legal_entity",
          displayName: removedParty!.displayName,
          normalizedName: removedParty!.normalizedName,
          documentType: removedParty!.documentType as "cpf" | "cnpj" | null,
          document: removedParty!.document,
          notes: removedParty!.notes,
          removedAt: removedParty!.removedAt,
          removedBy: removedParty!.removedBy,
          removalReason: removedParty!.removalReason,
          createdAt: removedParty!.createdAt,
          updatedAt: removedParty!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async restoreParty(
    caseId: string,
    partyId: string,
    input: RestoreCasePartyInput,
    actorId: string,
    correlationId: string
  ): Promise<CaseParty> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // Valida e incrementa a versão da raiz
        const [caseRow] = await tx
          .update(legalCases)
          .set({ version: sql`${legalCases.version} + 1`, updatedAt: new Date() })
          .where(and(eq(legalCases.id, caseId), eq(legalCases.version, input.expectedVersion)))
          .returning();

        if (!caseRow) {
          throw new ConflictError("Conflito de concorrência ao restaurar parte (expectedVersion incompatível).");
        }

        const [party] = await tx
          .select()
          .from(caseParties)
          .where(
            and(
              eq(caseParties.id, partyId),
              eq(caseParties.caseId, caseId),
              isNotNull(caseParties.removedAt)
            )
          )
          .limit(1);

        if (!party) {
          throw new NotFoundError("Parte não encontrada ou não se encontra removida.");
        }

        // Verifica se uma parte ativa equivalente já existe
        if (party.clientId) {
          const [activeEq] = await tx
            .select({ id: caseParties.id })
            .from(caseParties)
            .where(
              and(
                eq(caseParties.caseId, caseId),
                eq(caseParties.clientId, party.clientId),
                eq(caseParties.side, party.side),
                eq(caseParties.proceduralRole, party.proceduralRole),
                isNull(caseParties.removedAt)
              )
            )
            .limit(1);

          if (activeEq) {
            throw new ConflictError(
              "Já existe uma parte ativa vinculada a este cliente com o mesmo polo e papel processual.",
              "ACTIVE_PARTY_EXISTS"
            );
          }
        } else if (party.document && party.documentType) {
          const [activeEq] = await tx
            .select({ id: caseParties.id })
            .from(caseParties)
            .where(
              and(
                eq(caseParties.caseId, caseId),
                eq(caseParties.documentType, party.documentType),
                eq(caseParties.document, party.document),
                eq(caseParties.side, party.side),
                eq(caseParties.proceduralRole, party.proceduralRole),
                isNull(caseParties.removedAt)
              )
            )
            .limit(1);

          if (activeEq) {
            throw new ConflictError(
              "Já existe uma parte ativa cadastrada com este documento, polo e papel processual.",
              "ACTIVE_PARTY_EXISTS"
            );
          }
        }

        const [restoredParty] = await tx
          .update(caseParties)
          .set({
            removedAt: null,
            removedBy: null,
            removalReason: null,
            updatedAt: new Date(),
          })
          .where(eq(caseParties.id, partyId))
          .returning();

        await tx.insert(auditEvents).values({
          actorId,
          action: "case.party_restored",
          entityType: "legal_case",
          entityId: caseId,
          correlationId,
          affectedFields: ["parties", "version"],
          metadata: { partyId },
        });

        return {
          id: restoredParty!.id,
          caseId: restoredParty!.caseId,
          clientId: restoredParty!.clientId,
          side: restoredParty!.side as CasePartySide,
          proceduralRole: restoredParty!.proceduralRole,
          personType: restoredParty!.personType as "individual" | "legal_entity",
          displayName: restoredParty!.displayName,
          normalizedName: restoredParty!.normalizedName,
          documentType: restoredParty!.documentType as "cpf" | "cnpj" | null,
          document: restoredParty!.document,
          notes: restoredParty!.notes,
          removedAt: restoredParty!.removedAt,
          removedBy: restoredParty!.removedBy,
          removalReason: restoredParty!.removalReason,
          createdAt: restoredParty!.createdAt,
          updatedAt: restoredParty!.updatedAt,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }
}
