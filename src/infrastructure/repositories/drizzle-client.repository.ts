import { eq, and, or, isNull, ilike, desc, count, inArray } from "drizzle-orm";
import { getDb } from "../database/client";
import {
  clients,
  clientContacts,
  clientAddresses,
} from "../database/schema/clients";
import { auditEvents } from "../database/schema/audit";
import { normalizeDigits, normalizeSearchName } from "@/domain/validation/document-validators";
import {
  ConflictError,
  NotFoundError,
  ForbiddenError,
} from "@/domain/errors/domain-errors";
import type { Client, ClientContact, ClientAddress, ClientStatus, PersonType } from "@/domain/entities/client";
import type {
  ClientRepositoryPort,
  ListClientsResult,
} from "@/application/ports/client-repository.port";
import type {
  CreateClientInput,
  PatchClientInput,
  ListClientsQuery,
} from "@/domain/validation/client-schemas";

/**
 * Trata erros de constraint do PostgreSQL e converte em erros semânticos de domínio.
 */
function handleDatabaseError(error: unknown): never {
  const pgError = error as { code?: string; detail?: string; constraint?: string } | null | undefined;

  if (pgError?.code === "23505") {
    const detail = String(pgError?.detail ?? "");
    const constraint = String(pgError?.constraint ?? "");

    if (constraint.includes("cpf") || detail.includes("cpf")) {
      throw new ConflictError("CPF já cadastrado na plataforma.");
    }
    if (constraint.includes("cnpj") || detail.includes("cnpj")) {
      throw new ConflictError("CNPJ já cadastrado na plataforma.");
    }
    if (constraint.includes("contacts_primary") || detail.includes("is_primary")) {
      throw new ConflictError("Já existe um contato principal cadastrado para este tipo.");
    }
    if (constraint.includes("addresses_primary") || detail.includes("is_primary")) {
      throw new ConflictError("Já existe um endereço principal cadastrado para este cliente.");
    }

    throw new ConflictError("Conflito de unicidade em registro existente.");
  }

  throw error;
}

export class DrizzleClientRepository implements ClientRepositoryPort {
  async create(
    input: CreateClientInput,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const db = getDb();

    try {
      return await db.transaction(async (tx) => {
        // 1. Inserção do cliente
        const [clientRow] = await tx
          .insert(clients)
          .values({
            personType: input.personType,
            status: input.status,
            name: input.name ?? null,
            normalizedName: input.name ? normalizeSearchName(input.name) : null,
            cpf: input.cpf ?? null,
            birthDate: input.birthDate ?? null,
            companyName: input.companyName ?? null,
            normalizedCompanyName: input.companyName ? normalizeSearchName(input.companyName) : null,
            tradeName: input.tradeName ?? null,
            normalizedTradeName: input.tradeName ? normalizeSearchName(input.tradeName) : null,
            cnpj: input.cnpj ?? null,
            notes: input.notes ?? null,
          })
          .returning();

        if (!clientRow) {
          throw new Error("Falha ao inserir cliente.");
        }

        const clientId = clientRow.id;
        const insertedContacts: ClientContact[] = [];
        const insertedAddresses: ClientAddress[] = [];

        // 2. Inserção de contatos
        if (input.contacts && input.contacts.length > 0) {
          for (const c of input.contacts) {
            const [contactRow] = await tx
              .insert(clientContacts)
              .values({
                clientId,
                type: c.type,
                value: c.value,
                label: c.label ?? null,
                isPrimary: c.isPrimary,
              })
              .returning();

            if (contactRow) {
              insertedContacts.push({
                id: contactRow.id,
                clientId: contactRow.clientId,
                type: contactRow.type as ClientContact["type"],
                value: contactRow.value,
                label: contactRow.label,
                isPrimary: contactRow.isPrimary,
                createdAt: contactRow.createdAt,
                updatedAt: contactRow.updatedAt,
              });
            }
          }
        }

        // 3. Inserção de endereços
        if (input.addresses && input.addresses.length > 0) {
          for (const a of input.addresses) {
            const [addressRow] = await tx
              .insert(clientAddresses)
              .values({
                clientId,
                postalCode: a.postalCode ?? null,
                street: a.street,
                number: a.number,
                complement: a.complement ?? null,
                neighborhood: a.neighborhood,
                city: a.city,
                state: a.state ?? null,
                country: a.country,
                type: a.type,
                isPrimary: a.isPrimary,
              })
              .returning();

            if (addressRow) {
              insertedAddresses.push({
                id: addressRow.id,
                clientId: addressRow.clientId,
                postalCode: addressRow.postalCode,
                street: addressRow.street,
                number: addressRow.number,
                complement: addressRow.complement,
                neighborhood: addressRow.neighborhood,
                city: addressRow.city,
                state: addressRow.state,
                country: addressRow.country,
                type: addressRow.type as ClientAddress["type"],
                isPrimary: addressRow.isPrimary,
                createdAt: addressRow.createdAt,
                updatedAt: addressRow.updatedAt,
              });
            }
          }
        }

        // 4. Registro atômico de auditoria
        await tx.insert(auditEvents).values({
          actorId,
          action: "client.created",
          entityType: "client",
          entityId: clientId,
          correlationId,
          affectedFields: [
            "personType",
            "status",
            input.personType === "individual" ? "name" : "companyName",
            ...(input.cpf ? ["cpf"] : []),
            ...(input.cnpj ? ["cnpj"] : []),
            ...(insertedContacts.length > 0 ? ["contacts"] : []),
            ...(insertedAddresses.length > 0 ? ["addresses"] : []),
          ],
          metadata: {},
        });

        return {
          id: clientRow.id,
          personType: clientRow.personType as PersonType,
          status: clientRow.status as ClientStatus,
          name: clientRow.name,
          cpf: clientRow.cpf,
          birthDate: clientRow.birthDate,
          companyName: clientRow.companyName,
          tradeName: clientRow.tradeName,
          cnpj: clientRow.cnpj,
          notes: clientRow.notes,
          createdAt: clientRow.createdAt,
          updatedAt: clientRow.updatedAt,
          archivedAt: clientRow.archivedAt,
          archivedBy: clientRow.archivedBy,
          archiveReason: clientRow.archiveReason,
          contacts: insertedContacts,
          addresses: insertedAddresses,
        };
      });
    } catch (error) {
      handleDatabaseError(error);
    }
  }

  async findById(id: string): Promise<Client | null> {
    const db = getDb();

    const [clientRow] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, id))
      .limit(1);

    if (!clientRow) {
      return null;
    }

    const contactsRows = await db
      .select()
      .from(clientContacts)
      .where(eq(clientContacts.clientId, id));

    const addressesRows = await db
      .select()
      .from(clientAddresses)
      .where(eq(clientAddresses.clientId, id));

    return {
      id: clientRow.id,
      personType: clientRow.personType as PersonType,
      status: clientRow.status as ClientStatus,
      name: clientRow.name,
      cpf: clientRow.cpf,
      birthDate: clientRow.birthDate,
      companyName: clientRow.companyName,
      tradeName: clientRow.tradeName,
      cnpj: clientRow.cnpj,
      notes: clientRow.notes,
      createdAt: clientRow.createdAt,
      updatedAt: clientRow.updatedAt,
      archivedAt: clientRow.archivedAt,
      archivedBy: clientRow.archivedBy,
      archiveReason: clientRow.archiveReason,
      contacts: contactsRows.map((c) => ({
        id: c.id,
        clientId: c.clientId,
        type: c.type as ClientContact["type"],
        value: c.value,
        label: c.label,
        isPrimary: c.isPrimary,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      addresses: addressesRows.map((a) => ({
        id: a.id,
        clientId: a.clientId,
        postalCode: a.postalCode,
        street: a.street,
        number: a.number,
        complement: a.complement,
        neighborhood: a.neighborhood,
        city: a.city,
        state: a.state,
        country: a.country,
        type: a.type as ClientAddress["type"],
        isPrimary: a.isPrimary,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      })),
    };
  }

  async findByCpf(cpf: string): Promise<Client | null> {
    const db = getDb();
    const cleanCpf = normalizeDigits(cpf);

    const [clientRow] = await db
      .select()
      .from(clients)
      .where(eq(clients.cpf, cleanCpf))
      .limit(1);

    if (!clientRow) return null;
    return this.findById(clientRow.id);
  }

  async findByCnpj(cnpj: string): Promise<Client | null> {
    const db = getDb();
    const cleanCnpj = normalizeDigits(cnpj);

    const [clientRow] = await db
      .select()
      .from(clients)
      .where(eq(clients.cnpj, cleanCnpj))
      .limit(1);

    if (!clientRow) return null;
    return this.findById(clientRow.id);
  }

  async list(query: ListClientsQuery): Promise<ListClientsResult> {
    const db = getDb();
    const whereConditions = [];

    // Filtro de arquivamento: por padrão omite arquivados salvo se includeArchived for true
    if (!query.includeArchived) {
      whereConditions.push(isNull(clients.archivedAt));
    }

    if (query.status) {
      whereConditions.push(eq(clients.status, query.status));
    }

    if (query.type) {
      whereConditions.push(eq(clients.personType, query.type));
    }

    // Estratégia de Pesquisa Obrigatória (Ajuste 4)
    if (query.q && query.q.trim().length > 0) {
      const q = query.q.trim();
      const digits = normalizeDigits(q);
      const searchOrs = [];

      // CPF: somente comparação exata de 11 dígitos
      if (digits.length === 11) {
        searchOrs.push(eq(clients.cpf, digits));
      }

      // CNPJ: somente comparação exata de 14 dígitos
      if (digits.length === 14) {
        searchOrs.push(eq(clients.cnpj, digits));
      }

      // Busca textual por ILIKE parametrizado em nome, razão social ou nome fantasia
      searchOrs.push(ilike(clients.name, `%${q}%`));
      searchOrs.push(ilike(clients.companyName, `%${q}%`));
      searchOrs.push(ilike(clients.tradeName, `%${q}%`));

      whereConditions.push(or(...searchOrs));
    }

    const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

    // Total de registros para paginação
    const countResult = await db
      .select({ totalCount: count() })
      .from(clients)
      .where(whereClause);
    const totalCount = countResult[0]?.totalCount ?? 0;

    // Listagem paginada com ordenação determinística
    const offset = (query.page - 1) * query.limit;
    const clientRows = await db
      .select()
      .from(clients)
      .where(whereClause)
      .orderBy(desc(clients.createdAt), desc(clients.id))
      .limit(query.limit)
      .offset(offset);

    // Busca contatos e endereços associados aos clientes retornados
    const clientIds = clientRows.map((r) => r.id);
    const contactsMap = new Map<string, ClientContact[]>();
    const addressesMap = new Map<string, ClientAddress[]>();

    if (clientIds.length > 0) {
      const allContacts = await db
        .select()
        .from(clientContacts)
        .where(inArray(clientContacts.clientId, clientIds));

      for (const c of allContacts) {
        const list = contactsMap.get(c.clientId) ?? [];
        list.push({
          id: c.id,
          clientId: c.clientId,
          type: c.type as ClientContact["type"],
          value: c.value,
          label: c.label,
          isPrimary: c.isPrimary,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        });
        contactsMap.set(c.clientId, list);
      }

      const allAddresses = await db
        .select()
        .from(clientAddresses)
        .where(inArray(clientAddresses.clientId, clientIds));

      for (const a of allAddresses) {
        const list = addressesMap.get(a.clientId) ?? [];
        list.push({
          id: a.id,
          clientId: a.clientId,
          postalCode: a.postalCode,
          street: a.street,
          number: a.number,
          complement: a.complement,
          neighborhood: a.neighborhood,
          city: a.city,
          state: a.state,
          country: a.country,
          type: a.type as ClientAddress["type"],
          isPrimary: a.isPrimary,
          createdAt: a.createdAt,
          updatedAt: a.updatedAt,
        });
        addressesMap.set(a.clientId, list);
      }
    }

    const items: Client[] = clientRows.map((r) => ({
      id: r.id,
      personType: r.personType as PersonType,
      status: r.status as ClientStatus,
      name: r.name,
      cpf: r.cpf,
      birthDate: r.birthDate,
      companyName: r.companyName,
      tradeName: r.tradeName,
      cnpj: r.cnpj,
      notes: r.notes,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      archivedAt: r.archivedAt,
      archivedBy: r.archivedBy,
      archiveReason: r.archiveReason,
      contacts: contactsMap.get(r.id) ?? [],
      addresses: addressesMap.get(r.id) ?? [],
    }));

    return {
      items,
      total: Number(totalCount),
    };
  }

  async patch(
    id: string,
    input: PatchClientInput,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const existing = await this.findById(id);

    if (!existing) {
      throw new NotFoundError("Cliente não encontrado.");
    }

    const db = getDb();

    try {
      await db.transaction(async (tx) => {
        const affectedFields: string[] = [];

        // 1. Atualização dos campos principais do cliente
        const updateData: Record<string, unknown> = {
          updatedAt: new Date(),
        };

        if (input.status !== undefined) {
          updateData["status"] = input.status;
          affectedFields.push("status");
        }
        if (input.name !== undefined) {
          updateData["name"] = input.name;
          updateData["normalizedName"] = input.name ? normalizeSearchName(input.name) : null;
          affectedFields.push("name");
        }
        if (input.cpf !== undefined) {
          updateData["cpf"] = input.cpf;
          affectedFields.push("cpf");
        }
        if (input.birthDate !== undefined) {
          updateData["birthDate"] = input.birthDate;
          affectedFields.push("birthDate");
        }
        if (input.companyName !== undefined) {
          updateData["companyName"] = input.companyName;
          updateData["normalizedCompanyName"] = input.companyName ? normalizeSearchName(input.companyName) : null;
          affectedFields.push("companyName");
        }
        if (input.tradeName !== undefined) {
          updateData["tradeName"] = input.tradeName;
          updateData["normalizedTradeName"] = input.tradeName ? normalizeSearchName(input.tradeName) : null;
          affectedFields.push("tradeName");
        }
        if (input.cnpj !== undefined) {
          updateData["cnpj"] = input.cnpj;
          affectedFields.push("cnpj");
        }
        if (input.notes !== undefined) {
          updateData["notes"] = input.notes;
          affectedFields.push("notes");
        }

        await tx
          .update(clients)
          .set(updateData)
          .where(eq(clients.id, id));

        // 2. Sincronização de contatos (Ajuste Obrigatório 7)
        if (input.contacts !== undefined) {
          affectedFields.push("contacts");
          const existingContactIds = new Set((existing.contacts ?? []).map((c) => c.id));
          const sentContactIds = new Set<string>();

          for (const contact of input.contacts) {
            if (contact.id) {
              // Verifica se o ID enviado realmente pertence ao cliente da URL
              if (!existingContactIds.has(contact.id)) {
                throw new ForbiddenError(
                  `O contato com ID '${contact.id}' não pertence a este cliente.`
                );
              }
              sentContactIds.add(contact.id);

              await tx
                .update(clientContacts)
                .set({
                  type: contact.type,
                  value: contact.value,
                  label: contact.label ?? null,
                  isPrimary: contact.isPrimary,
                  updatedAt: new Date(),
                })
                .where(and(eq(clientContacts.id, contact.id), eq(clientContacts.clientId, id)));
            } else {
              // Novo contato na coleção
              await tx.insert(clientContacts).values({
                clientId: id,
                type: contact.type,
                value: contact.value,
                label: contact.label ?? null,
                isPrimary: contact.isPrimary,
              });
            }
          }

          // Registros existentes omitidos da coleção enviada são removidos
          const contactsToRemove = Array.from(existingContactIds).filter(
            (contactId) => !sentContactIds.has(contactId)
          );

          if (contactsToRemove.length > 0) {
            await tx
              .delete(clientContacts)
              .where(
                and(
                  eq(clientContacts.clientId, id),
                  inArray(clientContacts.id, contactsToRemove)
                )
              );
          }
        }

        // 3. Sincronização de endereços (Ajuste Obrigatório 7)
        if (input.addresses !== undefined) {
          affectedFields.push("addresses");
          const existingAddressIds = new Set((existing.addresses ?? []).map((a) => a.id));
          const sentAddressIds = new Set<string>();

          for (const address of input.addresses) {
            if (address.id) {
              // Verifica se o ID enviado pertence ao cliente da URL
              if (!existingAddressIds.has(address.id)) {
                throw new ForbiddenError(
                  `O endereço com ID '${address.id}' não pertence a este cliente.`
                );
              }
              sentAddressIds.add(address.id);

              await tx
                .update(clientAddresses)
                .set({
                  postalCode: address.postalCode ?? null,
                  street: address.street,
                  number: address.number,
                  complement: address.complement ?? null,
                  neighborhood: address.neighborhood,
                  city: address.city,
                  state: address.state ?? null,
                  country: address.country,
                  type: address.type,
                  isPrimary: address.isPrimary,
                  updatedAt: new Date(),
                })
                .where(and(eq(clientAddresses.id, address.id), eq(clientAddresses.clientId, id)));
            } else {
              // Novo endereço
              await tx.insert(clientAddresses).values({
                clientId: id,
                postalCode: address.postalCode ?? null,
                street: address.street,
                number: address.number,
                complement: address.complement ?? null,
                neighborhood: address.neighborhood,
                city: address.city,
                state: address.state ?? null,
                country: address.country,
                type: address.type,
                isPrimary: address.isPrimary,
              });
            }
          }

          // Endereços existentes omitidos são removidos
          const addressesToRemove = Array.from(existingAddressIds).filter(
            (addressId) => !sentAddressIds.has(addressId)
          );

          if (addressesToRemove.length > 0) {
            await tx
              .delete(clientAddresses)
              .where(
                and(
                  eq(clientAddresses.clientId, id),
                  inArray(clientAddresses.id, addressesToRemove)
                )
              );
          }
        }

        // 4. Registro de auditoria append-only na mesma transação
        if (affectedFields.length > 0) {
          await tx.insert(auditEvents).values({
            actorId,
            action: "client.updated",
            entityType: "client",
            entityId: id,
            correlationId,
            affectedFields,
            metadata: {},
          });
        }
      });
    } catch (error) {
      handleDatabaseError(error);
    }

    const updated = await this.findById(id);
    if (!updated) {
      throw new NotFoundError("Cliente não encontrado após atualização.");
    }
    return updated;
  }

  async archive(
    id: string,
    reason: string | undefined,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundError("Cliente não encontrado.");
    }

    const db = getDb();

    try {
      await db.transaction(async (tx) => {
        // Arquivamento operacional: status NÃO é alterado (Ajuste Obrigatório 1)
        await tx
          .update(clients)
          .set({
            archivedAt: new Date(),
            archivedBy: actorId,
            archiveReason: reason ?? null,
            updatedAt: new Date(),
          })
          .where(eq(clients.id, id));

        await tx.insert(auditEvents).values({
          actorId,
          action: "client.archived",
          entityType: "client",
          entityId: id,
          correlationId,
          affectedFields: ["archivedAt", "archivedBy", "archiveReason"],
          metadata: reason ? { reason } : {},
        });
      });
    } catch (error) {
      handleDatabaseError(error);
    }

    const archived = await this.findById(id);
    if (!archived) {
      throw new NotFoundError("Cliente não encontrado.");
    }
    return archived;
  }

  async restore(
    id: string,
    actorId: string,
    correlationId: string
  ): Promise<Client> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundError("Cliente não encontrado.");
    }

    const db = getDb();

    try {
      await db.transaction(async (tx) => {
        // Restauração operacional: status NÃO é alterado (Ajuste Obrigatório 1)
        await tx
          .update(clients)
          .set({
            archivedAt: null,
            archivedBy: null,
            archiveReason: null,
            updatedAt: new Date(),
          })
          .where(eq(clients.id, id));

        await tx.insert(auditEvents).values({
          actorId,
          action: "client.restored",
          entityType: "client",
          entityId: id,
          correlationId,
          affectedFields: ["archivedAt", "archivedBy", "archiveReason"],
          metadata: {},
        });
      });
    } catch (error) {
      handleDatabaseError(error);
    }

    const restored = await this.findById(id);
    if (!restored) {
      throw new NotFoundError("Cliente não encontrado.");
    }
    return restored;
  }
}
