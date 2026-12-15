# KURGAN 06 | OFFICIAL BOT

Production-ready **Public Discord Bot** (`discord.py` v2.0+ with `app_commands` slash commands, persistent `discord.ui` Views/Buttons/Modals, `aiosqlite`, and a built-in zero-dependency HTTP `/health` keep-alive server) plus an interactive web workbench with live hosting controls.

## Repository Structure

- `bot/main.py` — Complete standalone Python `discord.py` v2.0+ Public Bot (no `GUILD_ID` required)
- `bot/requirements.txt` — Python dependencies (`discord.py`, `aiosqlite`, `python-dotenv`)
- `bot/Dockerfile` & `bot/Procfile` — Ready-to-deploy 24/7 container & PaaS manifests
- `render.yaml` — One-click Render Blueprint for 24/7 cloud hosting directly from GitHub
- `server.ts` & `src/` — Web workbench with Bot Hosting & Secret Token panel, Live Simulator, Config Editor, and Code Explorer

## Deploy 24/7 From GitHub (Render / Koyeb / Railway)

GitHub hosts your source code rather than running permanent background servers directly. Connect this GitHub repository to a cloud host for true 24/7 uptime:

1. **Create a Web Service from GitHub**
   - **Render (Blueprint):** Open [Render](https://render.com) → **New → Blueprint** → select `gitakumari803101-debug/KURGAN-06-OFFICIAL-BOT` (uses `render.yaml` automatically).
   - **Koyeb / Railway:** Create a new service from this GitHub repository using `bot/Dockerfile` (build context `./bot`, port `8080`, health check `/health`).
2. **Add Environment Secret**
   - In your host's Environment Variables panel, add `DISCORD_TOKEN` with your Discord Bot Token.
   - In the Discord Developer Portal → **Bot**, enable **Presence**, **Server Members**, and **Message Content** under Privileged Gateway Intents.
3. **Optional 24/7 Keep-Alive Ping (Free Tiers)**
   - Point [UptimeRobot](https://uptimerobot.com) or [cron-job.org](https://cron-job.org) at `https://<your-service-url>/health` every 5 minutes, **or** add `.github/workflows/keep-alive.yml` directly in GitHub with a `BOT_HEALTH_URL` repository secret:

```yaml
name: Keep Bot Awake
on:
  schedule:
    - cron: '*/5 * * * *'
  workflow_dispatch:
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Ping /health endpoint
        env:
          BOT_HEALTH_URL: ${{ secrets.BOT_HEALTH_URL }}
        run: |
          if [ -n "$BOT_HEALTH_URL" ]; then
            curl -fsS --max-time 15 "$BOT_HEALTH_URL"
          fi
```
