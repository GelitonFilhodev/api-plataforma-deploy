# CI/CD — GitHub Actions → VPS Azure

Workflow: `.github/workflows/ci-cd.yml`
Script executado na VPS: `scripts/deploy-vps.sh`

## O que é automatizado

| Gatilho | Jobs |
|---|---|
| PR ou push em `develop` / `main` | `ci-api` (`npm ci`, `tsc`, `build`, `test`, `lint`), `ci-web` (`npm ci`, `build`), `ci-docker` (compose prod + build das duas imagens) |
| Push (ou merge) em `main` | Todos os jobs acima + `deploy-prod`: SSH na VPS, `git fetch/reset`, `docker compose up -d --build`, seed idempotente, healthcheck e rollback automático se falhar |

O `.env` **não é versionado nem sobrescrito** — o script não roda `git clean -fd` nem `down -v` (preserva MySQL, Grafana, Prometheus e certificados do Let's Encrypt).

## 1. Preparar a VPS (uma vez)

```bash
# Usuário dedicado sem senha, com acesso ao grupo docker
sudo adduser --disabled-password --gecos "" deploy
sudo usermod -aG docker deploy

# Chave Ed25519 gerada na sua máquina local (não na VPS)
ssh-keygen -t ed25519 -a 200 -C "github-actions-deploy"
# Copie a chave pública para a VPS:
ssh-copy-id -i ~/.ssh/id_ed25519.pub deploy@<IP-DA-VPS>

# Na VPS, clone o repositório como deploy e configure o .env de produção
sudo -u deploy git clone https://github.com/GelitonFilhodev/api-plataforma-deploy.git /home/deploy/api-plataforma-deploy
cd /home/deploy/api-plataforma-deploy
sudo -u deploy cp .env.example .env
# editar .env com BASE_DOMAIN, chaves de 32 bytes Base64, senhas, ACME_EMAIL, etc.

# Fingerprint da chave do host (para verificar MITM no SSH)
ssh <IP-DA-VPS> ssh-keygen -l -f /etc/ssh/ssh_host_ed25519_key.pub | cut -d ' ' -f2
```

Teste o deploy manual antes de habilitar o GitHub Actions:

```bash
sudo -u deploy bash /home/deploy/api-plataforma-deploy/scripts/deploy-vps.sh
```

> O script valida `https://api.${BASE_DOMAIN}/docs` e `https://painel.${BASE_DOMAIN}/login`. Portanto DNS (`api`, `painel` e `*.${BASE_DOMAIN}`) e portas 80/443 precisam estar liberados antes do primeiro deploy.

## 2. Cadastrar os Secrets no GitHub

Em **Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Valor |
|---|---|
| `VPS_HOST` | IP público da VPS Azure |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | Conteúdo completo da chave privada `~/.ssh/id_ed25519` (de `BEGIN` a `END`) |
| `VPS_PORT` | `22` (opcional) |
| `VPS_SSH_FINGERPRINT` | Fingerprint SHA256 do host (recomendado) |
| `VPS_APP_DIR` | `/home/deploy/api-plataforma-deploy` (opcional; padrão `$HOME/api-plataforma-deploy`) |

## 3. Endurecimento recomendado

- Restringir a porta 22 no NSG da Azure ao IP de saída do GitHub Actions (ou usar Tailscale / Cloudflare Tunnel) + `fail2ban`.
- O usuário `deploy` entra no grupo `docker` (equivalente a root na VPS); não dar acesso SSH a outras pessoas.
- Caso o healthcheck falhe, o script restaura o commit anterior e marca o job como falhado — verifique `docker compose ... logs` antes de tentar de novo.
- Para forçar um redeploy sem novo commit: **Actions → CI / CD → Run workflow** (o `workflow_dispatch` está habilitado).
