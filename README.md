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