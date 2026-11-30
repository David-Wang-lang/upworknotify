# Upwork Notify

Local dashboard and background worker. Google Apps Script watches each Gmail account and posts Upwork message notifications to this app, which stores them in SQLite and forwards them to Telegram.

The web app and the worker are two processes. They share one SQLite database. The worker delivers Telegram messages and applies retention. Restarting the dashboard does not stop delivery. Gmail monitoring lives in each Google account, so this app does not store a Gmail password.

## Local setup

Requirements: Node.js 22 or newer, and npm. A Telegram bot is entered later in the dashboard.

```bash
npm install
cp .env.example .env
npm run setup
npm run dev
```

Open http://localhost:3000 and sign in with the administrator created by setup.

```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD='choose-a-long-password' npm run setup
```

`npm run setup` creates the database, applies migrations, and generates `ENCRYPTION_KEY` and `SESSION_SECRET` when they are missing. The Telegram bot token is entered in the dashboard and stored encrypted. It does not belong in `.env`.

## Connect a Gmail account

Google Apps Script cannot call `http://localhost`. For a local test, start a temporary Cloudflare tunnel in another terminal:

```bash
cloudflared tunnel --url http://localhost:3000
```

Copy the `https://….trycloudflare.com` URL into `WEBHOOK_PUBLIC_URL` in `.env`, then restart `npm run dev`. Do not hardcode that URL anywhere else. It changes every time the tunnel starts.

In the dashboard:

1. Add an account with the Upwork profile name and the Gmail address that receives that profile's mail. No Gmail password is requested.
2. Copy the API key when it is shown. The database keeps only a hash.
3. Use Copy Google Apps Script and follow the steps in the dialog. Install that script in the matching Gmail account.
4. In the Apps Script editor, run `checkSetup`, then `setup`, then `testSample`.
5. `setup` installs one trigger, about once a minute, and does not import older mail.
6. `testLatest` sends the newest real Upwork message as a test and does not move the script's cursor.

On a later visit, Setup script accepts the saved key, or rotates a new one. Rotating a key stops the previously installed script until you paste the replacement.

## What to verify

1. Create an account without a Gmail password and confirm an API key is shown once.
2. Generate the script and confirm it contains that account's webhook URL, account ID, and API key, and no Telegram bot token.
3. Save the Telegram bot and channel, then run Check setup and Test sample.
4. Run `checkSetup` in Apps Script and confirm the account becomes Active.
5. Run `testSample` with an inbox that has no Upwork mail. The notification is marked as a test and names the profile you configured.
6. Run `testLatest` after a real Upwork message. Confirm the profile comes from the account, not the greeting.
7. Send the same Gmail message again and confirm a second delivery job is not created.
8. Stop the worker, leave a pending delivery, start the worker, and confirm it is picked up.
9. Add a second account and confirm its notifications use the second profile name.

## Scripts

- `npm run dev` starts Next.js and the worker.
- `npm test` runs unit tests.
- `npm run typecheck` runs TypeScript.
- `npm run build` builds the web app and the worker bundle.
- `npm run backup -- data/backup.db` writes a SQLite backup.

The reusable Apps Script template is `scripts/apps-script/UpworkNotify.gs`. The dashboard fills in the webhook URL, account ID, and API key.

## Migration checklist

The `0001_webhooks` migration keeps existing rows and removes IMAP credentials:

- Profiles, Gmail addresses, Telegram channel overrides, notes, and colors stay.
- Notification history and delivery jobs stay. New rows are deduplicated by Gmail message ID.
- Mailbox cursors are dropped.
- Stored Gmail app passwords are dropped. Each existing account needs a new API key from Rotate key.
- Accounts with no heartbeat show Pending setup until `checkSetup` or the trigger runs.

## Deploy

Production is the same VPS as the other apps. Caddy already terminates HTTPS for `upwork.jobapplicationtracking.tech`. PM2 runs `upwork-notify-web` on `127.0.0.1:3010` and `upwork-notify-worker`. The database and `.env` stay in `/home/deploy/upworknotify`, outside each release.

Every push and pull request runs the tests. A push to `main` that passes is uploaded to `/home/deploy/upworknotify/releases/<sha>`. `scripts/deploy.sh` installs, builds, points `/home/deploy/upworknotify/app` at that release, and reloads both processes. If the new release does not answer with its own revision, the previous release is restored.

| GitHub secret | Value |
|---|---|
| `DEPLOY_HOST` | `179.197.86.236` |
| `DEPLOY_USER` | `deploy` |
| `DEPLOY_SSH_KEY` | private key `~/.ssh/bidbot_vps`, including the BEGIN and END lines |

The server host key is pinned in `deployment/known_hosts`. A `DEPLOY_KNOWN_HOSTS` secret is not used.

The first deploy creates `/home/deploy/upworknotify/.env` and an administrator. The generated password is stored only in `/home/deploy/upworknotify/.admin-password` on the server.

## Limits

The script searches `from:email.upwork.com subject:(message OR messages)` and then checks each message. A Gmail search is day-granular, so the script also keeps a cursor, a 10-minute overlap, and the Gmail message IDs it has already accepted. Telegram delivery is at-least-once: a crash after Telegram accepts a message can leave the local receipt unwritten, so a retry may send it again. Upwork's own delay before it sends mail is outside this app.
