# Plataforma de Deploy — Terabits

API e interface web para cadastro e gerenciamento de aplicações, variáveis de ambiente criptografadas, deploys assíncronos, rollback e integração com webhooks do GitHub.

O projeto combina uma API **NestJS** com infraestrutura local baseada em **Docker Compose** (MySQL, Redis, Traefik, Prometheus, cAdvisor e Grafana) e um frontend separado em **Next.js** dentro do diretório `web/`.

## Status da implementação

### Implementado

- Cadastro, consulta e remoção de aplicações (`apps`).
- Autenticação JWT (`POST /auth/login`, `GET /auth/me`) com perfis `ADMIN` e `DEVELOPER` (`auth` e `users`).
- Scripts de seed para criação de usuários `ADMIN` e `DEVELOPER`.
- Gerenciamento de variáveis de ambiente por aplicação (`env-vars`) com criptografia `AES-256-GCM` para segredos.
- Deploy assíncrono com filas BullMQ/Redis (`deployments`).
- Build de imagem Docker a partir de repositório Git usando o CLI `docker` e push opcional para o GitHub Container Registry (GHCR).
- Abstração de provisionamento via contrato `InfrastructureProvider` (atualmente utilizando `MockInfrastructureProvider`).
- Histórico, logs de build (`buildLogs`) e status dos deployments.
- Rollback reutilizando imagem (`imageTag`) e snapshot de variáveis (`envSnapshot`) de um deploy estável anterior.
- Webhooks do GitHub (`POST /webhooks/github`) validados por HMAC SHA-256 sobre o corpo bruto.
- Auditoria de operações realizadas por usuários autenticados (`audit`).
- Documentação interativa da API via Swagger em `/docs`.
- Stack de infraestrutura e observabilidade no Docker Compose (MySQL, Redis, Traefik, Prometheus, cAdvisor e Grafana).
- Base do frontend em `web/` (login, listagem, cadastro, detalhes, variáveis de ambiente e configurações).

### Em desenvolvimento / Roadmap técnico

- Implementação real do `DockerVpsProvider` com `dockerode` (pull do GHCR, limites de CPU/memória, política `unless-stopped` e injeção de labels do Traefik).
- Endpoints de leitura de logs em runtime (`GET /apps/:id/logs` e streaming via Server-Sent Events).
- Telas operacionais no frontend: aba de Deployments, botão de deploy manual, modal de rollback, console de logs em tempo real e gráficos de métricas.
- Edição de variáveis de ambiente existentes (`PUT`/`PATCH`).
- Integração da API NestJS com a API HTTP do Prometheus para expor métricas no painel.
- Configuração de produção na VPS (rede `terabits-proxy-net`, HTTPS/Let's Encrypt, permissões de `/var/run/docker.sock`) e repositórios de exemplo para QA ponta a ponta.

## Tecnologias

### API

- Node.js 22+
- TypeScript
- NestJS
- TypeORM
- MySQL 8.4
- BullMQ e Redis 7
- Docker *(build e push executados pelo worker via CLI)*
- Dockerode *(dependência instalada para futura integração; não é usada pelo pipeline atual)*
- JWT
- AES-256-GCM
- Swagger / OpenAPI
- Vitest e Supertest
- Oxlint e Prettier

### Frontend

- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS

### Infraestrutura

- Docker Compose
- Traefik
- Prometheus
- cAdvisor
- Grafana

## Arquitetura

```text
Cliente / frontend (Next.js)
       |
       | HTTP + JWT
       v
API NestJS
├── Controllers e ValidationPipe
├── Guards JWT e roles
├── Services e regras de negócio
├── TypeORM -> MySQL
├── BullMQ -> Redis
├── Pipeline de deploy -> Git + Docker
└── InfrastructureProvider -> provisionamento
```

Os módulos principais são registrados em `src/app.module.ts`. A API utiliza `TypeORM` com entidades carregadas automaticamente, validação global via `ValidationPipe` (`whitelist: true`), CORS habilitado e documentação Swagger em `/docs`.

O corpo bruto das requisições (`rawBody`) é habilitado em `src/main.ts` para permitir a validação HMAC dos webhooks do GitHub.

### Módulos da API

| Módulo | Responsabilidade |
| --- | --- |
| `apps` | Cadastro, consulta e remoção das aplicações implantáveis |
| `auth` | Login, emissão e validação de JWT |
| `users` | Usuários, perfis (`ADMIN`/`DEVELOPER`) e criação via seed |
| `env-vars` | Variáveis por aplicação e criptografia AES-256-GCM |
| `deployments` | Enfileiramento, pipeline, histórico e rollback |
| `webhooks` | Recepção e validação de eventos do GitHub |
| `audit` | Registro de operações realizadas por usuários autenticados |

## Modelo de dados

### Usuários (`users`)

- `id`
- `name`
- `email` (único)
- `passwordHash`
- `role`: `ADMIN` ou `DEVELOPER`
- `createdAt`

As senhas são armazenadas como hash. Os usuários podem ser criados pelos scripts de seed definidos em `package.json`.

### Aplicações (`apps`)

- `id`
- `name` (único)
- `repoUrl`
- `branch`
- `port`
- `createdAt`

Representa um repositório Git que será clonado, construído e implantado.

### Variáveis de ambiente (`env_vars`)

- `id`
- `key`
- `value` (não selecionado por padrão nas consultas do TypeORM)
- `isSecret`
- `appId`
- `createdAt`

A combinação `(appId, key)` é única. Quando `isSecret` é `true`, o valor é criptografado com AES-256-GCM antes da persistência, utilizando o formato versionado:

```text
v1:iv:authTag:dadosCriptografados
```

O campo `value` não é selecionado por padrão nas consultas do TypeORM. O serviço abre uma query específica com `addSelect` ao listar variáveis e retorna o valor mascarado (`********`) quando `isSecret` é verdadeiro; para variáveis não secretas, o valor é retornado normalmente.

### Deployments (`deployments`)

- `id`
- `appId`
- `commitHash`
- `imageTag`
- `status`
- `envSnapshot`
- `buildLogs`
- `isRollback`
- `createdAt`

Estados possíveis:

| Estado | Significado |
| --- | --- |
| `QUEUED` | Job registrado e aguardando processamento |
| `BUILDING` | Clone e construção da imagem em andamento |
| `DEPLOYING` | Provisionamento do container em andamento |
| `RUNNING` | Deploy ativo |
| `FAILED` | Falha no pipeline |
| `SUPERSEDED` | Deploy substituído por uma versão posterior |

### Auditoria (`audit_logs`)

O interceptor de auditoria registra operações realizadas por usuários autenticados, incluindo:

- ator e perfil
- ação executada
- aplicação relacionada
- variável relacionada
- status HTTP da resposta
- data/hora

Como o interceptor audita operações de usuários autenticados, rotas sem `JwtAuthGuard` (como os endpoints de `deployments` no estado atual) não registram um ator autenticado até que os guards sejam aplicados.

## Segurança e autorização

- Login em `POST /auth/login` e perfil autenticado em `GET /auth/me`.
- Autenticação por Bearer JWT nas rotas protegidas.
- Perfis suportados: `ADMIN` e `DEVELOPER`.
- `RolesGuard` limita operações por perfil.
- Aplicações e variáveis exigem autenticação e perfil autorizado; a remoção de aplicação (`DELETE /apps/:id`) é restrita a `ADMIN`.
- Variáveis sensíveis são criptografadas com AES-256-GCM.
- Webhooks do GitHub usam HMAC SHA-256 sobre o corpo bruto e comparação com `timingSafeEqual` no cabeçalho `X-Hub-Signature-256`.
- O frontend possui o componente `RequireAuth` para proteger rotas visuais.

## Fluxo de deploy

1. Uma aplicação é cadastrada com URL do repositório, branch e porta.
2. `POST /apps/:appId/deployments` cria um registro `QUEUED`.
3. Um job `process-deployment` é enviado à fila `deployments` no Redis.
4. O worker:
   - altera o estado para `BUILDING`;
   - clona o repositório Git;
   - resolve `HEAD` para o hash real do commit;
   - valida a existência de `Dockerfile` na raiz;
   - constrói a imagem Docker;
   - envia opcionalmente a imagem ao GHCR (quando `GHCR_ENABLED=true`);
   - altera o estado para `DEPLOYING`;
   - solicita o provisionamento ao `InfrastructureProvider`.
5. Em caso de sucesso, o deploy recebe `RUNNING` e deploys anteriores em execução recebem `SUPERSEDED`.
6. Logs são acumulados em `buildLogs`.
7. Em caso de erro, o deploy recebe `FAILED`.

O pipeline usa `attempts: 1`; falhas não são repetidas automaticamente pela configuração atual.

### Rollback

O rollback é permitido apenas para deploys `RUNNING` ou `SUPERSEDED` que possuam `imageTag`. O novo registro:

- reutiliza o `commitHash` e a `imageTag` do deploy alvo;
- reutiliza o `envSnapshot` de variáveis;
- recebe `isRollback: true`;
- pula a etapa de build (`skipBuild: true`);
- volta a provisionar a imagem existente.

### Provedor de infraestrutura

O contrato `InfrastructureProvider` define:

- `deploy(input)`
- `stopPreviousContainers(appName, keepContainerId)`

Atualmente o módulo registra `MockInfrastructureProvider`, que simula criação de containers, injeção de variáveis e encerramento dos containers anteriores. O contrato permite substituir esse mock por uma implementação real (como Dockerode ou outro provedor) sem alterar o worker.

## Webhooks do GitHub

O endpoint `POST /webhooks/github` aceita eventos `push` e `ping`.

Validações realizadas:

- presença de `GITHUB_WEBHOOK_SECRET`;
- presença do corpo bruto da requisição;
- formato e assinatura HMAC SHA-256 do cabeçalho `X-Hub-Signature-256`;
- eventos `ping` são aceitos sem disparar deploy;
- eventos diferentes de `push` e `ping` são ignorados;
- payloads de exclusão ou commit vazio são ignorados;
- `after` deve conter hash SHA-1 válido;
- branch deve ser uma referência `refs/heads/...`;
- repositório e branch devem corresponder a uma aplicação cadastrada.

Quando há correspondência, um deployment é criado para cada aplicação encontrada, retornando a quantidade e os IDs dos deploys disparados.

## Estrutura do projeto

```text
.
├── src/
│   ├── apps/           # Aplicações gerenciadas
│   ├── auth/           # Login, JWT e autorização por perfil
│   ├── audit/          # Registro de ações
│   ├── deployments/    # Pipeline, filas e rollback
│   ├── env-vars/       # Variáveis de ambiente e criptografia
│   ├── users/          # Usuários e seed
│   └── webhooks/       # Webhooks do GitHub
├── web/                # Frontend Next.js
├── infra/              # Configurações do Traefik, Prometheus e Grafana
├── test/               # Testes E2E
├── docker-compose.yml
└── Dockerfile
```

## Pré-requisitos

- Node.js 22 ou superior
- npm
- Docker e Docker Compose
- Git
- MySQL 8.4 *(caso não use o Docker Compose)*
- Redis 7 *(caso não use o Docker Compose)*

## Configuração

Crie o arquivo de ambiente a partir do exemplo:

```bash
cp .env.example .env
```

Principais variáveis de ambiente da API:

```dotenv
# Servidor
PORT=3000

# Banco de dados (MySQL)
DB_HOST=localhost
DB_PORT=3307
DB_USERNAME=root
DB_PASSWORD=root
DB_NAME=plataforma

# Fila (Redis)
REDIS_HOST=localhost
REDIS_PORT=6379

# Segurança
JWT_SECRET=troque-este-segredo
ENV_ENCRYPTION_KEY=chave-base64-de-32-bytes
GITHUB_WEBHOOK_SECRET=segredo-configurado-no-github

# Publicação de imagens (opcional)
GHCR_ENABLED=false
GHCR_PREFIX=ghcr.io/seu-usuario

# Seed de usuários (opcional / uso temporário)
USER_SEED_NAME=Nome do usuário
USER_SEED_EMAIL=email@example.com
USER_SEED_PASSWORD=senha-segura
```

> `ENV_ENCRYPTION_KEY` deve ser uma string Base64 representando exatamente 32 bytes.

No frontend (`web/.env.local`), mantenha a API na porta `3000` e execute o Next.js na porta `3002` para evitar conflito:

```dotenv
API_URL=http://localhost:3000
NEXT_PUBLIC_USE_MOCK=false
```

> Para desenvolver a interface sem depender da API, altere para `NEXT_PUBLIC_USE_MOCK=true`. A variável `API_URL` é consumida no servidor pelo proxy do Next.js (`next.config.ts`).

## Executando localmente

### 1. Subir infraestrutura

Na raiz do projeto:

```bash
docker compose up -d mysql redis traefik prometheus cadvisor grafana
```

O MySQL fica exposto na porta `3307` do host, conforme o `docker-compose.yml`.

### 2. Instalar dependências e iniciar a API

```bash
npm install
npm run start:dev
```

A API ficará disponível em `http://localhost:3000`.

### 3. Executar o frontend

Em outro terminal, mantendo a API na porta `3000`:

```bash
cd web
npm install
npm run dev -- -p 3002
```

O frontend ficará disponível em `http://localhost:3002`, apontando para a API configurada em `API_URL` no `web/.env.local`.

Os serviços HTTP ficam em `web/src/services/`; tipos e validações em `web/src/types/` e `web/src/lib/`; dados de demonstração em `web/src/mocks/`.

## Executando com Docker

O perfil `app` inicia a API junto com os serviços definidos no Compose:

```bash
docker compose --profile app up -d
```

> Atenção: no `docker-compose.yml` atual, a variável `DB_USERNAME` do serviço `api` está configurada com o valor de `MYSQL_ROOT_PASSWORD`. Revise esse mapeamento antes de subir o perfil `app` (veja também a seção *Troubleshooting*).

Para construir somente a imagem da API:

```bash
docker build -t plataforma-api:local .
```

## Seeds de usuários

Passe as credenciais diretamente no comando (ou exporte-as na sessão do shell) e execute o script correspondente.

**Bash / Zsh / WSL / Git Bash:**

```bash
USER_SEED_NAME="Administrador" \
USER_SEED_EMAIL="admin@example.com" \
USER_SEED_PASSWORD="senha-segura" \
npm run seed:admin
```

Para criar um usuário com perfil `DEVELOPER`:

```bash
USER_SEED_NAME="Desenvolvedor" \
USER_SEED_EMAIL="dev@example.com" \
USER_SEED_PASSWORD="senha-segura" \
npm run seed:developer
```

**PowerShell (Windows):**

```powershell
$env:USER_SEED_NAME="Administrador"
$env:USER_SEED_EMAIL="admin@example.com"
$env:USER_SEED_PASSWORD="senha-segura"
npm run seed:admin
```

Para criar um usuário com perfil `DEVELOPER` no PowerShell, troque o último comando por `npm run seed:developer` e ajuste os valores de `$env:USER_SEED_*`.

## API

Com a aplicação em execução, a documentação Swagger fica disponível em `http://localhost:3000/docs`.

Principais rotas:

- `POST /auth/login`
- `GET /auth/me`
- `POST /apps`
- `GET /apps`
- `GET /apps/:id`
- `DELETE /apps/:id` *(restrito a `ADMIN`)*
- `POST /apps/:id/envs`
- `GET /apps/:id/envs`
- `DELETE /apps/:id/envs/:envId`
- `POST /apps/:appId/deployments`
- `GET /apps/:appId/deployments`
- `GET /apps/:appId/deployments/:id`
- `POST /apps/:appId/deployments/:deploymentId/rollback`
- `POST /webhooks/github`

### Exemplos de payload

Criar uma aplicação:

```json
{
  "name": "minha-api",
  "repoUrl": "https://github.com/usuario/minha-api.git",
  "branch": "main",
  "port": 3000
}
```

Criar uma variável de ambiente:

```json
{
  "key": "DATABASE_URL",
  "value": "mysql://...",
  "isSecret": true
}
```

Disparar deploy:

```json
{
  "commitHash": "HEAD",
  "envOverrides": {
    "NODE_ENV": "production"
  }
}
```

Os DTOs aplicam validação por `class-validator`; campos não permitidos são removidos pelo `whitelist` global.

## Matriz de permissões

| Operação | Público | `DEVELOPER` | `ADMIN` |
| --- | --- | --- | --- |
| Login | Sim | — | — |
| Consultar perfil autenticado | — | Sim | Sim |
| Criar aplicação | — | Sim | Sim |
| Listar aplicações | — | Sim | Sim |
| Consultar aplicação | — | Sim | Sim |
| Remover aplicação | — | Não | Sim |
| Criar variável de ambiente | — | Sim | Sim |
| Listar variáveis de ambiente | — | Sim | Sim |
| Remover variável de ambiente | — | Sim | Sim |
| Criar/listar/consultar deployment | Sim ⚠️ (sem guard) | Sim ⚠️ | Sim ⚠️ |
| Executar rollback | Sim ⚠️ (sem guard) | Sim ⚠️ | Sim ⚠️ |
| Receber webhook do GitHub | Validação por assinatura | — | — |

> Importante: os controllers de `deployments` não possuem `JwtAuthGuard` ou `RolesGuard` declarados no código atual. Caso também não haja um guard global registrado em `app.module.ts`, essas rotas permanecem abertas; revise essa proteção antes de qualquer exposição pública.

## Limitações e pontos de atenção

- O `InfrastructureProvider` ativo é o `MockInfrastructureProvider`. Ele simula o provisionamento e não cria containers reais.
- Dockerode está instalado como dependência, mas ainda não é usado pela implementação ativa do provedor.
- `GHCR_ENABLED=false` desativa o push da imagem para o GHCR.
- No `docker-compose.yml` atual, a variável `DB_USERNAME` do serviço `api` está configurada com o valor de `MYSQL_ROOT_PASSWORD`; revise antes de usar o perfil `app`.
- As variáveis de ambiente do pipeline e do seed não estão todas presentes no `.env.example`; confirme o arquivo real antes de executar.
- `synchronize: true` está habilitado no TypeORM. Evite usá-lo como estratégia única em produção; prefira migrations.
- O pipeline registra `attempts: 1`, portanto falhas não recebem retry automático nessa configuração.
- Os logs de build/deploy são persistidos no banco, mas não há endpoint de runtime ou streaming de logs implementado.
- O frontend possui base de interface e mocks, mas várias telas operacionais ainda dependem de integração ou implementação.
- O Compose expõe o Traefik e o dashboard em portas locais; proteja o dashboard antes de usar em ambiente público.
- O MySQL é publicado na porta `3307` no host e na porta `3306` dentro da rede Docker.
- Os containers da aplicação precisam acessar o Docker host e a rede adequada para um provedor real de infraestrutura.

## Troubleshooting

### API não inicia por falta de variáveis de banco

Verifique se o arquivo `.env` foi criado e se as seguintes variáveis estão presentes:

```dotenv
DB_HOST=localhost
DB_PORT=3307
DB_USERNAME=root
DB_PASSWORD=root
DB_NAME=plataforma
```

Se a API estiver rodando dentro do Compose, os valores internos devem apontar para os nomes dos serviços:

```dotenv
DB_HOST=mysql
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=root
DB_NAME=plataforma
```

O serviço `api` no Compose atual usa `DB_USERNAME` com o valor de `MYSQL_ROOT_PASSWORD`. Isso pode não representar a configuração desejada; revise essa definição antes de iniciar o perfil `app`.

### Porta 3000 já está em uso

Isso pode ocorrer quando a API e o frontend são iniciados na mesma porta. Ajuste uma das portas:

```bash
cd web
npm run dev -- -p 3002
```

No caso da API, configure `PORT` no ambiente antes de iniciar:

```dotenv
PORT=3000
```

### Erro de conexão com MySQL

- Confirme que o container está ativo: `docker compose ps mysql`
- Confirme a saúde do container: `docker compose logs mysql`
- Verifique se a porta `3307` não está ocupada.
- Confirme `DB_HOST`, `DB_PORT`, usuário e senha.

### Erro de conexão com Redis

- Confirme que o Redis está ativo: `docker compose ps redis`
- Verifique a saúde: `docker compose logs redis`
- Confirme `REDIS_HOST` e `REDIS_PORT`.

### Erro de chave de criptografia

`ENV_ENCRYPTION_KEY` deve representar exatamente 32 bytes em Base64. Chaves inválidas fazem a aplicação falhar ao inicializar o serviço de criptografia.

Exemplo de geração local em ambientes que possuem OpenSSL:

```bash
openssl rand -base64 32
```

Não reutilize essa chave em produção sem uma estratégia segura de armazenamento e rotação.

### Webhook do GitHub retorna assinatura inválida

- Confirme que `GITHUB_WEBHOOK_SECRET` é igual ao segredo cadastrado no GitHub.
- Confirme que a URL recebida aponta para `/webhooks/github`.
- O cabeçalho deve ser enviado como `X-Hub-Signature-256`.
- O evento deve ser enviado como `push` ou `ping`.

### Aplicação não dispara deploy pelo webhook

O repositório e a branch do webhook precisam corresponder aos dados cadastrados. O projeto normaliza URLs removendo barras finais e `.git`, mas os valores ainda precisam representar o mesmo repositório.

Verifique:

- `repoUrl` da aplicação;
- branch cadastrada;
- branch enviada no campo `ref`;
- URL do repositório no payload;
- presença de `GITHUB_WEBHOOK_SECRET`.

### Build falha com Dockerfile ausente

O pipeline exige que o repositório tenha um `Dockerfile` na raiz. A aplicação falhará se o arquivo estiver em outro diretório ou não existir.

### Deploy não cria container real

O provedor ativo atualmente é `MockInfrastructureProvider`. Para provisionamento real, será necessário implementar e registrar um provedor que use Dockerode ou outro mecanismo de infraestrutura.

### Frontend não acessa a API

- Confirme se a API está em execução.
- Verifique a porta configurada no frontend.
- Confirme CORS na API.
- Confirme `API_URL` em `web/.env.local`; o proxy usa essa URL em `next.config.ts`.
- Se estiver usando mocks, confirme o valor de `NEXT_PUBLIC_USE_MOCK`.

Exemplo para API em `localhost:3000` e frontend em `3002`:

```dotenv
# web/.env.local
API_URL=http://localhost:3000
NEXT_PUBLIC_USE_MOCK=false
```

## Observabilidade

Com o Compose em execução:

- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001`
- cAdvisor: `http://localhost:8081`
- Dashboard do Traefik: `http://localhost:8080`

As credenciais padrão do Grafana podem ser alteradas no arquivo `.env`.

## Testes e qualidade

```bash
# Testes unitários
npm run test

# Testes E2E
npm run test:e2e

# Cobertura
npm run test:cov

# Lint
npm run lint

# Formatação
npm run format

# Build de produção
npm run build
```

## Licença

Este projeto está marcado como privado e não possui licença pública definida.