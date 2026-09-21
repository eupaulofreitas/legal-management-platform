# ADR 0001: Arquitetura Técnica Inicial e Bootstrap da Plataforma

- **Status**: Aceita
- **Data**: 20/09/2026
- **Contexto**: Fase 0 (Bootstrap/Fundação Técnica) da Plataforma de Gestão Jurídica

---

## 1. Contexto

A Plataforma de Gestão Jurídica necessita de uma fundação tecnológica moderna, segura, escalável, tipada e modular, com foco em implantação na nuvem e facilidade de manutenção. 

O sistema atenderá a fluxos críticos de escritórios e departamentos jurídicos (futuramente abrangendo clientes, processos, prazos, audiências, publicações e inteligência artificial generativa). 

Por essa razão, é fundamental estabelecer premissas sólidas de arquitetura limpa, separação entre apresentação, casos de uso, domínio e infraestrutura, além de governança rigorosa sobre segredos e dependências desde o primeiro dia.

---

## 2. Decisões Arquiteturais

### 2.1 Frontend e API Server-Side: Next.js + TypeScript com App Router
- **Decisão**: Adoção do **Next.js** (versão estável 16+, App Router) com **TypeScript** em modo estrito (`strict: true`) e convenção de diretório `src/` com alias `@/*`.
- **Racional**: O Next.js combina renderização server-side (SSR) otimizada para web apps corporativos, Server Components, API Route Handlers unificados no mesmo repositório e facilidade de empacotamento em contêiner Docker para o Google Cloud Run.

### 2.2 Runtime Backend: Node.js (v24 LTS)
- **Decisão**: Execução do backend em ambiente **Node.js** com TypeScript estrito.
- **Racional**: Ecossistema maduro, amplo suporte a bibliotecas de segurança, suporte nativo aos SDKs oficiais do Google Cloud e Firebase, e excelente desempenho de I/O não bloqueante.

### 2.3 Banco de Dados Principal: Google Cloud SQL for PostgreSQL
- **Decisão**: Uso de **PostgreSQL** como o único banco de dados relacional principal da plataforma, hospedado em produção no **Google Cloud SQL for PostgreSQL**.
- **ORM / Query Builder**: Adoção do **Drizzle ORM** com migrations versionadas em `drizzle/` na raiz.
- **Alternativas consideradas**:
  - *Prisma*: Descartado devido à dependência de binários proprietários que aumentam a imagem de contêiner e o tempo de *cold start* em plataformas serverless como Cloud Run, além de maior complexidade de connection pooling.
  - *Firestore como banco principal*: Descartado expressamente. O domínio jurídico exige integridade referencial ACID estrita, relacionamentos complexos e transações que um banco relacional robusto como PostgreSQL entrega com excelência.
- **Racional do Drizzle**: TypeScript-first, zero binários externos, performance próxima do SQL puro e facilidade de integração com pool de conexões (`pg`).

### 2.4 Autenticação: Firebase Authentication
- **Decisão**: O **Firebase Authentication** é adotado como provedor de identidade do ecossistema.
- **Separação conceitual**: Autenticação (quem é o usuário) e autorização (o que o usuário pode fazer) são mantidas estritamente separadas. A validação de tokens JWT ocorre no backend (via Firebase Admin SDK) em todas as requisições protegidas; proteções visuais de rota no cliente não substituem a autorização no servidor.
- **Segurança de credenciais**: Em ambientes Google Cloud, o Admin SDK se autentica via Application Default Credentials (ADC) sem necessidade de chaves privadas ou service accounts fixos no repositório. Em desenvolvimento local, o sistema falha de maneira explícita e segura caso as credenciais não estejam configuradas.

### 2.5 Infraestrutura de Computação: Google Cloud Run
- **Decisão**: O aplicativo será executado em produção no **Google Cloud Run** em contêineres gerenciados.
- **Racional**: Escalabilidade sob demanda (inclusive scale to zero para economia de custos), gerenciamento automático de certificados HTTPS, integração nativa com o IAM e Secret Manager do Google Cloud.

### 2.6 Filosofia: Google-First, Não Google-Only
- **Decisão**: A arquitetura adota um princípio **Google-first, não Google-only**.
- **Racional**: Prioriza os serviços de ponta da plataforma Google Cloud (Cloud Run, Cloud SQL, Vertex AI / Gemini, Cloud Storage e Firebase Auth) maximizando a sinergia e a produtividade, mas mantém a arquitetura em camadas (Clean Architecture) com interfaces e portas bem definidas para evitar acoplamento irreversível a fornecedores específicos.

### 2.7 Validação de Entradas: Zod
- **Decisão**: Adoção do **Zod** para validação obrigatória de todas as variáveis de ambiente e cargas úteis no servidor.
- **Racional**: Prevenção de injeções e falhas em tempo de execução, garantindo tipagem TypeScript de ponta a ponta.

---

## 3. Consequências

### Positivas
- **Manutenibilidade**: A separação por camadas (`app`, `application`, `domain`, `infrastructure`, `config`) evita contaminação de regras de negócio em componentes React.
- **Segurança**: Eliminação absoluta de segredos no repositório, validação rigorosa no servidor e isolamento das credenciais de cliente e servidor.
- **Desempenho**: Imagem Docker enxuta sem binários pesados de ORM, rápida inicialização no Cloud Run.
- **Prontidão para Evolução**: A estrutura modular permite a adição futura dos módulos de domínio (processos, clientes, financeiro, IA) sem refatorações estruturais.

### Desafios / Atenção
- Requer disciplina da equipe para não expor variáveis de ambiente de backend via prefixo `NEXT_PUBLIC_`.
- Requer gerenciamento adequado do pool de conexões do PostgreSQL (`pg.Pool`) ao escalar contêineres concorrentes no Cloud Run.
