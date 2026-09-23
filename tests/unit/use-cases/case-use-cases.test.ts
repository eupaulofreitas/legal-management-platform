import { describe, it, expect, vi, beforeEach } from "vitest";
import { CreateLegalCaseUseCase } from "@/application/use-cases/create-legal-case.use-case";
import { GetLegalCaseUseCase } from "@/application/use-cases/get-legal-case.use-case";
import { PatchLegalCaseUseCase } from "@/application/use-cases/patch-legal-case.use-case";
import { ArchiveLegalCaseUseCase } from "@/application/use-cases/archive-legal-case.use-case";
import { RestoreLegalCaseUseCase } from "@/application/use-cases/restore-legal-case.use-case";
import { ManageCaseClientsUseCase } from "@/application/use-cases/manage-case-clients.use-case";
import { ManageCasePartiesUseCase } from "@/application/use-cases/manage-case-parties.use-case";
import type { LegalCaseRepositoryPort } from "@/application/ports/legal-case-repository.port";
import type { LegalCase, CaseClient, CaseParty } from "@/domain/entities/legal-case";

describe("Casos de Uso de Processos e Casos Jurídicos", () => {
  const sampleCase: LegalCase = {
    id: "case-123",
    caseType: "judicial",
    status: "active",
    phase: "knowledge",
    legalArea: "civil",
    title: "Processo Exemplo",
    currency: "BRL",
    courtSecrecy: false,
    accessClassification: "standard",
    source: "manual",
    openedAt: "2024-01-01",
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    clients: [],
    parties: [],
  };

  let mockRepo: LegalCaseRepositoryPort;

  beforeEach(() => {
    mockRepo = {
      create: vi.fn().mockResolvedValue(sampleCase),
      findById: vi.fn().mockResolvedValue(sampleCase),
      list: vi.fn().mockResolvedValue({ items: [sampleCase], total: 1 }),
      patch: vi.fn().mockResolvedValue({ ...sampleCase, version: 2, title: "Atualizado" }),
      archive: vi.fn().mockResolvedValue({ ...sampleCase, archivedAt: new Date(), version: 2 }),
      restore: vi.fn().mockResolvedValue({ ...sampleCase, archivedAt: null, version: 3 }),
      addClient: vi.fn().mockResolvedValue({
        id: "cc-1",
        caseId: "case-123",
        clientId: "client-abc",
        role: "represented",
        isPrimary: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseClient),
      patchClient: vi.fn().mockResolvedValue({
        id: "cc-1",
        caseId: "case-123",
        clientId: "client-abc",
        role: "assistant",
        isPrimary: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseClient),
      removeClient: vi.fn().mockResolvedValue({
        id: "cc-1",
        caseId: "case-123",
        clientId: "client-abc",
        role: "represented",
        isPrimary: false,
        removedAt: new Date(),
        removedBy: "actor-1",
        removalReason: "Substituição",
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseClient),
      restoreClient: vi.fn().mockResolvedValue({
        id: "cc-1",
        caseId: "case-123",
        clientId: "client-abc",
        role: "represented",
        isPrimary: false,
        removedAt: null,
        removedBy: null,
        removalReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseClient),
      addParty: vi.fn().mockResolvedValue({
        id: "cp-1",
        caseId: "case-123",
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "Réu Fulano",
        normalizedName: "reu fulano",
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseParty),
      patchParty: vi.fn().mockResolvedValue({
        id: "cp-1",
        caseId: "case-123",
        side: "opposing",
        proceduralRole: "executado",
        personType: "individual",
        displayName: "Réu Fulano",
        normalizedName: "reu fulano",
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseParty),
      removeParty: vi.fn().mockResolvedValue({
        id: "cp-1",
        caseId: "case-123",
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "Réu Fulano",
        normalizedName: "reu fulano",
        removedAt: new Date(),
        removedBy: "actor-1",
        removalReason: "Ilegitimidade passiva reconhecida",
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseParty),
      restoreParty: vi.fn().mockResolvedValue({
        id: "cp-1",
        caseId: "case-123",
        side: "opposing",
        proceduralRole: "reu",
        personType: "individual",
        displayName: "Réu Fulano",
        normalizedName: "reu fulano",
        removedAt: null,
        removedBy: null,
        removalReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as CaseParty),
    };
  });

  it("CreateLegalCaseUseCase deve delegar criação validada ao repositório", async () => {
    const useCase = new CreateLegalCaseUseCase(mockRepo);
    const input = {
      caseType: "extrajudicial",
      legalArea: "civil",
      title: "Análise Contratual",
      clientId: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
    };

    const result = await useCase.execute(input, "actor-1", "corr-1");
    expect(mockRepo.create).toHaveBeenCalledOnce();
    expect(result.id).toBe("case-123");
  });

  it("ManageCaseClientsUseCase deve delegar soft remove e restore ao repositório", async () => {
    const useCase = new ManageCaseClientsUseCase(mockRepo);

    // Remove
    const removeInput = { reason: "Revogação de mandato", expectedVersion: 1 };
    const removed = await useCase.removeClient("case-123", "cc-1", removeInput, "actor-1", "corr-1");
    expect(mockRepo.removeClient).toHaveBeenCalledWith("case-123", "cc-1", removeInput, "actor-1", "corr-1");
    expect(removed.removedAt).toBeDefined();

    // Restore
    const restoreInput = { expectedVersion: 2 };
    const restored = await useCase.restoreClient("case-123", "cc-1", restoreInput, "actor-1", "corr-1");
    expect(mockRepo.restoreClient).toHaveBeenCalledWith("case-123", "cc-1", restoreInput, "actor-1", "corr-1");
    expect(restored.removedAt).toBeNull();
  });

  it("ManageCasePartiesUseCase deve delegar soft remove e restore com auditoria ao repositório", async () => {
    const useCase = new ManageCasePartiesUseCase(mockRepo);

    // Remove
    const removeInput = { reason: "Desistência da ação contra este réu", expectedVersion: 1 };
    const removed = await useCase.removeParty("case-123", "cp-1", removeInput, "actor-1", "corr-1");
    expect(mockRepo.removeParty).toHaveBeenCalledWith("case-123", "cp-1", removeInput, "actor-1", "corr-1");
    expect(removed.removedAt).toBeDefined();

    // Restore
    const restoreInput = { expectedVersion: 2 };
    const restored = await useCase.restoreParty("case-123", "cp-1", restoreInput, "actor-1", "corr-1");
    expect(mockRepo.restoreParty).toHaveBeenCalledWith("case-123", "cp-1", restoreInput, "actor-1", "corr-1");
    expect(restored.removedAt).toBeNull();
  });

  it("ArchiveLegalCaseUseCase e RestoreLegalCaseUseCase devem preservar o versioning do agregado", async () => {
    const archiveUseCase = new ArchiveLegalCaseUseCase(mockRepo);
    const restoreUseCase = new RestoreLegalCaseUseCase(mockRepo);

    const archived = await archiveUseCase.execute("case-123", { reason: "Concluído", version: 1 }, "actor-1", "corr-1");
    expect(mockRepo.archive).toHaveBeenCalledWith("case-123", "Concluído", 1, "actor-1", "corr-1");
    expect(archived.archivedAt).toBeDefined();

    const restored = await restoreUseCase.execute("case-123", { version: 2 }, "actor-1", "corr-1");
    expect(mockRepo.restore).toHaveBeenCalledWith("case-123", 2, "actor-1", "corr-1");
    expect(restored.archivedAt).toBeNull();
  });

  it("GetLegalCaseUseCase deve retornar caso existente", async () => {
    const useCase = new GetLegalCaseUseCase(mockRepo);
    const result = await useCase.execute("case-123");
    expect(mockRepo.findById).toHaveBeenCalledWith("case-123");
    expect(result.id).toBe("case-123");
  });

  it("PatchLegalCaseUseCase deve delegar atualização com lock concorrente", async () => {
    const useCase = new PatchLegalCaseUseCase(mockRepo);
    const patchInput = { version: 1, title: "Atualizado" };
    const result = await useCase.execute("case-123", patchInput, "actor-1", "corr-1");
    expect(mockRepo.patch).toHaveBeenCalledWith("case-123", patchInput, "actor-1", "corr-1");
    expect(result.version).toBe(2);
  });
});
