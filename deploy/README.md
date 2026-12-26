# Deploying Solar Pilot (staging)

One Linux server on AWS runs everything with Docker Compose:

```
Internet ──► Caddy (web box: React files, HTTPS) ──/api──► API box ──► PostgreSQL
                                                              └──────► Mailpit (fake inbox)
```

| File | What it does |
|---|---|
| `apps/api/Dockerfile` | API box: Node, the compiled API, Chrome and fonts for PDFs. Also the `migrate` step |
| `apps/web/Dockerfile` | Web box: builds the React app; Caddy serves it |
| `deploy/Caddyfile` | The front door: HTTPS, `/api` to the API, everything else to React |
| `deploy/docker-compose.staging.yml` | Starts all boxes together, in the right order |
| `deploy/.env.example` | The settings the server needs (copy to `deploy/.env` on the server) |

## 1. The server (AWS EC2)

- Region: **Asia Pacific (Mumbai) ap-south-1**
- Image: **Ubuntu Server 24.04 LTS**, 64-bit (x86)
- Type: **t3.small** (2 GB memory: Chrome and password checks need it)
- Disk: **30 GB gp3**
- Key pair: create one, download the `.pem` file, keep it safe (it is the server's key)
- Security group (the firewall):
  - SSH, port 22, source **My IP** only
  - HTTP, port 80, source anywhere
  - HTTPS, port 443, source anywhere
- After launch: allocate an **Elastic IP** and attach it, so the address never changes

## 2. Prepare the server (once)

Connect from your computer:

```
ssh -i path\to\solar-pilot.pem ubuntu@<server-ip>
```

On the server:

```
# Docker
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit        # log in again so the docker group works

# 2 GB swap: extra memory for building the boxes
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# The code
git clone https://github.com/the-Learner005/solardesk-ai.git
cd solardesk-ai/deploy
cp .env.example .env
nano .env   # fill in, see below
```

In `.env`:
- `SITE_ADDRESS`: the server's IP with dashes + `.sslip.io`, e.g. IP `13.201.5.9` gives `13-201-5-9.sslip.io`
- `WEB_APP_URL`: the same with `https://` in front
- `POSTGRES_PASSWORD` and `JWT_SECRET`: run `openssl rand -hex 32` twice, one for each

## 3. Start

```
cd ~/solardesk-ai/deploy
docker compose -f docker-compose.staging.yml up -d --build
docker compose -f docker-compose.staging.yml ps
```

The first build takes about 10 minutes. Then open `https://<SITE_ADDRESS>`.

## 4. Everyday commands (from `~/solardesk-ai/deploy`)

| Task | Command |
|---|---|
| See what runs | `docker compose -f docker-compose.staging.yml ps` |
| Logs of the API | `docker compose -f docker-compose.staging.yml logs -f api` |
| Deploy new code | `git pull && docker compose -f docker-compose.staging.yml up -d --build` |
| Restart the API | `docker compose -f docker-compose.staging.yml restart api` |
| Stop everything | `docker compose -f docker-compose.staging.yml down` (data stays) |

Never add `-v` to `down` on the server: it deletes the database and uploads.

## 5. Read the staging emails (fake inbox)

The inbox page is not on the internet. Open a tunnel from your computer:

```
ssh -i path\to\solar-pilot.pem -L 8025:127.0.0.1:8025 ubuntu@<server-ip>
```

Keep it open and visit http://localhost:8025 (stop your local Mailpit first, it uses the same port).

## Still to do before production

- Real email with AWS SES (SPF, DKIM, DMARC)
- Database backups (daily `pg_dump` to S3)
- Uploaded pictures to S3
- Login token in an httpOnly cookie
- Automatic deploys from GitHub Actions
