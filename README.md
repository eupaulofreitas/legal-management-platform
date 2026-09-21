# Legal Management Platform

Plataforma de gestão jurídica desenvolvida com arquitetura Google-first.

---

## 1. Objetivo do Projeto

A **Legal Management Platform** é uma solução corporativa para gestão integrada de rotinas jurídicas, desenhada para escritórios e departamentos jurídicos de alta demanda. A plataforma combina arquitetura modular, segurança de dados em repouso e em trânsito, auditoria contínua e integração com inteligência artificial generativa no ecossistema Google Cloud.

> [!IMPORTANT]
> **AVISO DE SEGURANÇA**: **NUNCA** versione credenciais, chaves privadas, senhas ou arquivos de Service Account (`*.json`, `*.pem`, `*.key`) no repositório Git. Utilize o arquivo `.env.example` apenas como referência de nomenclatura. Em produção, todos os segredos são provisionados através do **Google Cloud Secret Manager**.

---

## 2. Arquitetura e Filosofia

A arquitetura do sistema segue princípios de **Clean Architecture** (Arquitetura Limpa / Portas e Adaptadores), garantindo que:
- A interface de usuário (UI) não acesse o banco de dados diretamente;
- Regras de negócio residam nas camadas de aplicação e domínio, desacopladas de componentes visuais;
- A infraestrutura utilize o princípio **Google-first, não Google-only**, aproveitando o ecossistema Google Cloud sem acoplamento cego;
- A autenticação seja separada conceitualmente da autorização.

### Decisões de Nuvem e Produção
- **Hospedagem / Computação**: **Google Cloud Run** (contêineres gerenciados e escaláveis);
- **Banco de Dados Principal**: **Google Cloud SQL for PostgreSQL** com migrações versionadas;
- **Identidade e Acesso**: **Firebase Authentication** com validação estrita de tokens no backend;
- **Inteligência Artificial**: **Google Cloud Vertex AI / Gemini API**, restrita estritamente a chamadas de servidor (nenhuma chave de IA exposta ao cliente).

Para detalhes completos das decisões de arquitetura, consulte o [ADR 0001: Arquitetura Técnica Inicial](docs/adr/0001-initial-architecture.md).

---

## 3. Stack Tecnológica

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript (modo estrito), Vanilla CSS modular
- **Backend**: Node.js 24 LTS, Next.js Route Handlers (Server-Side)
- **Banco de Dados**: PostgreSQL + Drizzle ORM
- **Autenticação**: Firebase Authentication SDK (Web Client & Admin SDK)
- **Validação**: Zod
- **Testes**: Vitest
- **Qualidade**: ESLint, TypeScript Compiler (`tsc`)

---

## 4. Estrutura de Diretórios

```
legal-management-platform/
├── docs/
│   └── adr/                   # Registros de Decisões de Arquitetura (ADRs)
├── drizzle/                    # Migrações SQL versionadas (Drizzle Kit)
├── src/
│   ├── app/                    # Rotas, layouts e handlers HTTP (Next.js App Router)
│   │   ├── api/health/         # Endpoint de integridade (GET /api/health)
│   │   ├── globals.css         # Design tokens e folhas de estilo globais
│   │   ├── layout.tsx          # Layout raiz da aplicação
│   │   └── page.tsx            # Página inicial de validação do bootstrap
│   ├── components/             # Componentes de apresentação reutilizáveis
│   ├── application/            # Casos de uso e contratos de portas (Ports)
│   ├── domain/                 # Entidades e regras de domínio da plataforma
│   ├── infrastructure/         # Adaptadores externos (PostgreSQL, Firebase, etc.)
│   │   ├── auth/               # Clientes do Firebase (Client e Admin SDK)
│   │   └── database/           # Pool do PostgreSQL e schema do Drizzle ORM
│   ├── lib/                    # Utilitários compartilhados puros
│   ├── config/                 # Schemas de validação de ambiente (Zod)
│   └── types/                  # Definições de tipos TypeScript compartilhados
├── tests/
│   ├── unit/                   # Testes unitários puros
│   └── integration/            # Testes de integração de endpoints
├── .env.example                # Modelo de variáveis de ambiente seguras
├── .gitignore                  # Regras de exclusão de arquivos e proteção de segredos
├── drizzle.config.ts           # Configuração de migrações do Drizzle ORM
├── next.config.ts              # Configuração do Next.js
├── package.json                # Manifesto de dependências e scripts npm
├── tsconfig.json               # Configuração do compilador TypeScript (modo estrito)
└── vitest.config.ts            # Configuração do executor de testes Vitest
```

---

## 5. Pré-requisitos

- **Node.js**: `v20.x` ou superior (recomendado `v24.x LTS`)
- **npm**: `v10.x` ou superior (recomendado `v11.x`)
- **Git**: `v2.x`

---

## 6. Instalação e Execução Local

### 1. Clonar o repositório e acessar a branch
```bash
git clone <url-do-repositorio>
cd legal-management-platform
git checkout chore/bootstrap-foundation
```

### 2. Instalar dependências
```bash
npm install
```

### 3. Configurar variáveis de ambiente
Copie o modelo de ambiente para um arquivo local:
```bash
cp .env.example .env.local
```
> [!NOTE]
> Os valores padrão definidos em `.env.example` permitem a inicialização e execução do servidor para testes sem necessidade de credenciais de produção.

### 4. Executar o servidor de desenvolvimento
```bash
npm run dev
```
Acesse a aplicação no navegador em [http://localhost:3000](http://localhost:3000).

---

## 7. Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento do Next.js |
| `npm run build` | Compila o bundle otimizado de produção |
| `npm run start` | Inicia o servidor Next.js em modo produção |
| `npm run lint` | Executa a verificação estática de código com ESLint |
| `npm run typecheck` | Executa a checagem rigorosa de tipos TypeScript (`tsc --noEmit`) |
| `npm run test` | Executa a suíte de testes com Vitest |
| `npm run test:watch` | Executa os testes em modo contínuo de observação |
| `npm run db:generate` | Gera novas migrações SQL no diretório `drizzle/` |
| `npm run db:migrate` | Executa as migrações no banco de dados configurado |

---

## 8. Verificação e Testes

Para executar toda a rotina de qualidade de código:
```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

O endpoint de health check pode ser verificado localmente em:
```
GET http://localhost:3000/api/health
```
Resposta esperada:
```json
{
  "status": "ok",
  "service": "legal-management-platform"
}
```

---

## 9. Módulo de Clientes e Modelo Relacional

O primeiro módulo funcional da plataforma implementa a gestão unificada de **Clientes**, estruturada em conformidade com as exigências de segurança jurídica, governança de dados e LGPD.

### 9.1 Distinção entre Status e Arquivamento
Na plataforma jurídica, **status contratual** e **arquivamento operacional** são conceitos independentes e ortogonais:
- **`status` (`prospect` | `active` | `former`)**: Representa estritamente a relação jurídica e negocial do cliente com o escritório de advocacia.
- **`archived_at` / `archived_by` / `archive_reason`**: Representa arquivamento operacional de visibilidade no sistema.
- **Regras Vinculantes**:
  - Arquivar um cliente **não altera** automaticamente seu status (um cliente `active` pode estar temporariamente arquivado por questões operacionais, e um cliente `former` pode estar arquivado ou não arquivado);
  - Restaurar um cliente **não altera** seu status anterior;
  - Não é permitido hard delete (exclusão física) de registros de clientes pela aplicação normal.

### 9.2 Regras de Unicidade e Registros Principais
As garantias de integridade são implementadas em camadas defensivas (validação Zod na aplicação e constraints parciais determinísticas no PostgreSQL):
1. **Contato Principal**: Cada cliente pode possuir **no máximo um contato principal POR TIPO** (um email principal, um phone principal, um mobile principal). Garantido no banco via índice parcial:
   ```sql
   CREATE UNIQUE INDEX "client_contacts_primary_per_type_idx" ON "client_contacts" ("client_id", "type") WHERE "is_primary" = true;
   ```
2. **Endereço Principal**: Cada cliente pode possuir **no máximo UM único endereço principal**, independentemente do tipo. Garantido no banco via:
   ```sql
   CREATE UNIQUE INDEX "client_addresses_primary_idx" ON "client_addresses" ("client_id") WHERE "is_primary" = true;
   ```
3. **CPF / CNPJ**: Validação algorítmica de Módulo 11 em TypeScript puro e unicidade garantida no PostgreSQL por índices parciais únicos sobre os documentos válidos. Adicionalmente, constraints estruturais no PostgreSQL garantem 11 dígitos para CPF (`cpf ~ '^[0-9]{11}$'`) e 14 dígitos para CNPJ (`cnpj ~ '^[0-9]{14}$'`) quando informados.
4. **Código Postal e UF**: Para endereços nacionais (`country = 'BR'`), o `postal_code` é obrigatório, normalizado e validado estritamente com 8 dígitos numéricos (`postal_code ~ '^[0-9]{8}$'`), e a coluna `state` deve pertencer às 27 UFs oficiais. Para endereços internacionais (`country <> 'BR'`), o `postal_code` é `varchar(20)`, opcional/nullable, aceitando formatos estrangeiros (como 5 dígitos ou alfanuméricos) sem caracteres de controle.

### 9.3 Estratégia de Pesquisa
- **Nome, Razão Social e Nome Fantasia**: Pesquisa textual segura via `ILIKE` parametrizado.
- **CPF e CNPJ**: Normalização prévia do termo de busca para dígitos puros. A consulta por documento só é acionada quando o termo atinge o comprimento exato (11 dígitos para CPF, 14 dígitos para CNPJ), realizando **comparação exata** (`cpf = '...'` ou `cnpj = '...'`), sem uso indevido de LIKE com coringas em índices numéricos.

### 9.4 Semântica de Atualização (`PATCH /api/clients/[id]`)
- Atualização estritamente parcial (método `PATCH`, não `PUT`) controlada por allowlist Zod;
- **Sincronização atômica de coleções (`contacts` e `addresses`)**:
  - Propriedade omitida no body: a coleção permanece inalterada;
  - Item com `id`: atualiza o registro existente vinculado;
  - Item sem `id`: cria um novo registro vinculado ao cliente;
  - Registro existente omitido da coleção enviada: removido da coleção;
  - Rejeição imediata (`HTTP 403 Forbidden`) se um `id` de contato ou endereço pertencer a outro cliente;
  - Toda a sincronização de coleções, dados principais e auditoria é executada atomicamente dentro de uma única transação de banco de dados (`db.transaction`).

### 9.5 Trilha de Auditoria e LGPD (`audit_events`)
- Tabela append-only para auditoria contínua de mutações (`client.created`, `client.updated`, `client.archived`, `client.restored`);
- **Sem exposição de PII**: A coluna `actor_id` armazena o UID estável do usuário autenticado no Firebase Authentication. `actor_email` e dados pessoais completos não são persistidos no log de auditoria;
- **Sobrevivência Independente**: A coluna `entity_id` não possui chave estrangeira `ON DELETE CASCADE`, garantindo que os registros de auditoria persistam de forma imutável mesmo em cenários de intervenções administrativas excepcionais;
- **`affected_fields`**: Registra apenas os nomes técnicos dos campos modificados, sem expor dados sensíveis do cliente.