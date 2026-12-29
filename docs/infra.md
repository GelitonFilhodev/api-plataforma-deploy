# Infraestrutura Base, Observabilidade e QA (Integrante 6)

Este documento descreve a infraestrutura base da plataforma (Docker Compose + Traefik), a stack de observabilidade (cAdvisor + Prometheus + Grafana) e os procedimentos operacionais de segurança (docker.sock / GHCR).

## Visão geral

Serviços definidos em `docker-compose.yml`:

| Serviço | Função | Porta (host) |
|---|---|---|
| `traefik` | Proxy reverso / roteamento por host (labels Docker) + TLS (Let's Encrypt) | 80, 443, 8080 (dashboard) |
| `mysql` | Banco de dados da plataforma | 3307 -> 3306 |
| `redis` | Fila/mensageria (BullMQ) | 6379 |
| `cadvisor` | Métricas de containers (CPU/memória/rede) | 8081 |
| `prometheus` | Coleta/armazenamento de métricas | 9090 |
| `grafana` | Dashboards de observabilidade | 3001 |
| `api` (profile `app`) | API NestJS da plataforma | 3000 |

Rede Docker compartilhada: `terabits-proxy-net` (nome fixo). Os containers de aplicações gerenciadas pela plataforma devem ser anexados a essa rede para serem roteados pelo Traefik.

## Subir o ambiente (desenvolvimento local)

Pré-requisitos: Docker + Docker Compose plugin.

```bash
cp .env.example .env
# Obrigatório: gerar ENV_ENCRYPTION_KEY e JWT_SECRET (32 bytes em Base64)
python3 -c "import base64, os; print(base64.b64encode(os.urandom(32)).decode())"
# Ajuste também GITHUB_WEBHOOK_SECRET, DB_* e USER_SEED_*

# Subir apenas a infraestrutura
docker compose up -d mysql redis traefik prometheus cadvisor grafana

# Ou subir tudo, incluindo a API em container
docker compose --profile app up -d --build

# Ver status
docker compose ps
```

A API usa `ConfigModule.forRoot()` e exige `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `ENV_ENCRYPTION_KEY` (32 bytes Base64), `JWT_SECRET` (32 bytes Base64) e `GITHUB_WEBHOOK_SECRET`. O serviço `api` do compose já repassa essas variáveis e monta `/var/run/docker.sock` com acesso de escrita para o `DockerVpsProvider` e para o worker (`git clone` + `docker build`, com `git` e `docker-cli` instalados na imagem). Em produção, substituir o socket direto por um `docker-socket-proxy` com permissões mínimas.

Para criar o usuário administrador inicial com a stack em container:

```bash
docker compose --profile app exec api node dist/users/seed-user.js ADMIN
# ou, com a API rodando localmente: npm run seed:admin
# credenciais em USER_SEED_NAME / USER_SEED_EMAIL / USER_SEED_PASSWORD (senha de 15 a 128 caracteres)
```

> **Nota SELinux (Fedora/Rocky):** em hosts com SELinux em modo `Enforcing`, containers com rótulo padrão (`container_t`) recebem `EACCES` ao conectar em `/var/run/docker.sock`, mesmo com `:z`/`:Z` — isso afeta o Traefik (roda como não-root e precisa ler o socket em modo RO) e a API (`DockerVpsProvider` + `docker build`). A VPS recomendada é **Ubuntu sem SELinux**. Se for obrigatório usar Fedora/Rocky, libere `setsebool -P container_connect_any 1` e/ou rode os serviços que acessam o socket com `security_opt: - label=disable` (reduz o isolamento; avalie um `docker-socket-proxy` em produção), além de ajustar o contexto dos arquivos de config montados (`chcon -Rt container_file_t infra/`).

## Endpoints locais

- API (local): http://localhost:3000 (Swagger: http://localhost:3000/docs)
- Traefik dashboard: http://localhost:8080 (e http://traefik.localhost quando resolvido)
- Prometheus: http://localhost:9090
- Grafana: http://localhost:3001 (usuário/senha do `.env`, padrão `admin`/`admin`)
- cAdvisor: http://localhost:8081

## Roteamento via Traefik (labels Docker)

O Traefik está configurado com `providers.docker` e `exposedByDefault=false`. Para expor um container:

```yaml
labels:
  - traefik.enable=true
  - traefik.http.routers.meu-app.rule=Host(`meu-app.localhost`)
  - traefik.http.routers.meu-app.entrypoints=web
  - traefik.http.services.meu-app.loadbalancer.server.port=3000
```

Regras importantes:
- O container deve estar na rede `terabits-proxy-net`.
- `server.port` deve ser a porta **interna** do container.
- Em produção, usar `entrypoints=websecure` + `tls.certresolver=letsencrypt` e um domínio real.

Exemplo (produção, HTTPS):

```yaml
labels:
  - traefik.enable=true
  - traefik.http.routers.meu-app.rule=Host(`meu-app.seudominio.com`)
  - traefik.http.routers.meu-app.entrypoints=websecure
  - traefik.http.routers.meu-app.tls.certresolver=letsencrypt
  - traefik.http.services.meu-app.loadbalancer.server.port=3000
```

## Observabilidade

- **cAdvisor** coleta métricas de CPU/memória/rede/disco dos containers.
- **Prometheus** faz scrape do cAdvisor (`cadvisor:8080`), do próprio Prometheus e do Traefik (`traefik:8080/metrics`). Config: `infra/prometheus/prometheus.yml`.
- **Grafana** provisiona automaticamente o datasource Prometheus e o dashboard "Containers - Visão Geral" (`infra/grafana/provisioning/`).

Para o painel da plataforma (Integrante 5) consumir métricas, a API pode consultar a API HTTP do Prometheus (ex.: `http://prometheus:9090/api/v1/query_range`). O endpoint/serviço de consulta na API é responsabilidade a ser alinhada entre Integrante 2/5/6.

## Segurança: acesso ao Docker socket (`/var/run/docker.sock`)

O Traefik (e futuramente o provider Docker da API, Integrante 2) precisam acessar o socket do Docker para descobrir/gerenciar containers. Isso concede **poder equivalente a root** no host — tratar como sensível.

Recomendações:
- Montar o socket como **somente leitura** quando possível (`:ro`). O Traefik só precisa leitura; o provider que cria containers (Integrante 2) precisará acesso de escrita — avaliar montar somente no serviço da API.
- **Não** expor o socket por TCP sem TLS.
- Rodar a plataforma em VPS dedicada/grupo de projetos confiável; não compartilhar o host com workloads não confiáveis.
- Usar um usuário/grupo dedicado no host para operação (ex.: grupo `docker`) e limitar quem tem SSH na VPS.
- Em hardening futuro, considerar um **Docker socket proxy** (ex.: `tecnativa/docker-socket-proxy`) expondo apenas os endpoints da API Docker necessários (containers, images, networks) e negar operações perigosas.
- Manter o dashboard do Traefik (`:8080`) restrito à rede interna/VPN ou protegido por autenticação em produção.

## Segurança: credenciais GHCR (GitHub Container Registry)

Usadas pelo pipeline de build/push de imagens (Integrante 3).

1. Criar um **Personal Access Token (classic)** no GitHub com permissões mínimas:
   - `read:packages`, `write:packages` (e `repo` apenas se os repositórios forem privados e o build precisar clonar via HTTPS com token).
2. Armazenar o token como segredo (nunca commitar). No `.env` da VPS:
   ```env
   GHCR_USERNAME=<usuario-ou-org>
   GHCR_TOKEN=<token>
   ```
3. Login no host/agente de build:
   ```bash
   echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USERNAME" --password-stdin
   ```
4. Para a plataforma automatizar: o worker (Integrante 3) deve ler as credenciais de variáveis de ambiente/secret store e nunca logar o token.
5. Rotacionar o token periodicamente e revogar em caso de vazamento.

## Checklist de validação ponta a ponta (QA)

Quando API + worker estiverem integrados (dependência dos Integrantes 1, 2, 3):

- [ ] Subir `docker compose up -d` (infra) e confirmar saúde de mysql/redis/traefik/prometheus/grafana/cadvisor.
- [ ] Cadastrar uma aplicação na plataforma.
- [ ] Disparar deploy (push/webhook) e confirmar build da imagem + push no GHCR.
- [ ] Confirmar container da app rodando e roteado pelo Traefik via subdomínio.
- [ ] Acessar a aplicação pelo domínio/subdomínio.
- [ ] Visualizar logs (build e runtime) no painel.
- [ ] Confirmar métricas da app no Prometheus/Grafana (cAdvisor) e no endpoint da plataforma.
- [ ] Executar rollback para versão anterior e validar.

## Repositórios de exemplo (validação)

Preparar 2–3 repositórios representando stacks da Terabits, cada um com Dockerfile padronizado:
- `exemplo-api-nestjs` (Node.js/NestJS)
- `exemplo-api-fastapi` (Python/FastAPI)
- `exemplo-web-nextjs` (Next.js)

Critérios do Dockerfile: build reproduzível, expõe porta configurável (`PORT`), usuário não-root quando possível, imagem final enxuta.

## Deploy automático (CI/CD)

O `.github/workflows/ci-cd.yml` valida PRs/pushes e, no merge em `main`, atualiza a stack na VPS Azure via SSH executando `scripts/deploy-vps.sh`. Configuração de usuário, chave e secrets em `docs/deploy-cicd.md`.
