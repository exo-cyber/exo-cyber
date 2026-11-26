# EXO-CYBER — WhatsApp bot + Telegram launcher

One Node.js project with three parts:

| Part | File | What it does |
|---|---|---|
| **Parent server** | `index.js`, `server.js`, `lib/sessions.js` | Boots everything, runs many WhatsApp sessions (multi-account), web dashboard + API, `/health` |
| **Telegram launcher** | `telegram.js` | Your Telegram bot: `/pair <number>` gives a WhatsApp pairing code, manage sessions from Telegram |
| **The bot itself** | `lib/handler.js` + `plugins/*.js` | Every command lives in its own plugin file |

`index.js` is a bridge only. Add a feature by dropping a file in `plugins/`.

---

## 1. Launch it from Telegram (step by step)

You already have a Telegram bot, so you only need its token.

1. In Telegram open **@BotFather** → `/mybots` → pick your bot → **API Token**. Copy it.
2. Get your own Telegram user ID from **@userinfobot** (so only you can use the launcher).
3. Copy `.env.example` to `.env` and fill in:
   ```
   TELEGRAM_BOT_TOKEN=123456:ABC...
   TELEGRAM_ADMIN_IDS=your_telegram_id
   OWNER_NUMBERS=2347075369608,27601129500
   ANTHROPIC_API_KEY=          # optional, enables the AI chatbot / recap
   ```
4. Start the server (section 2 or 3 below). The log should say `[telegram] launcher running`.
5. Open your bot in Telegram and send `/start`, then:
   ```
   /pair 2347012345678
   ```
   (digits only, country code first, no `+`)
6. The bot replies with a code like `ABCD-EFGH`. On that phone: **WhatsApp → Settings → Linked devices → Link a device → Link with phone number instead** → type the code (you have ~60 s).
7. Telegram tells you when the session is online. Send `.menu` on WhatsApp. The paired number is automatically an owner.

Telegram commands: `/pair`, `/sessions`, `/restart <id>`, `/delete <id>`, `/status`.
Use only **one** running copy per Telegram token (two copies = "409 Conflict").

## 2. Run locally

Needs Node 20+, ffmpeg (bundled via `ffmpeg-static`), and optionally `yt-dlp` on your PATH for `.play` / `.dl`.
```
npm install
cp .env.example .env     # then edit it
npm start
```
Dashboard: http://localhost:3000 (set `DASHBOARD_KEY` in `.env` to enable it).

## 3. Deploy on Railway (GitHub → Railway)

1. Push this folder to a GitHub repo. Railway detects the `Dockerfile` (it installs git, ffmpeg, yt-dlp).
2. In Railway → your service → **Variables**: add everything from `.env.example` (at least `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_IDS`, `OWNER_NUMBERS`).
3. **Important:** add a **Volume** mounted at `/data` and set `DATA_DIR=/data`. Without it, WhatsApp logins are wiped on every deploy and you must re-pair.
4. Deploy, then use `/pair` in Telegram.

## 4. Command reference

Prefix defaults to `.` — change with `.setprefix 🍆` (owner), or `PREFIX=` in `.env`.

- **General** menu help ping about status owner
- **AI system** chatbot clear protect affinity friend unfriend (+ owner: resetaffinity)
- **Stickers** s take toimg savesticker getsticker stickers
- **Media / Download** play tomp3 voice dl · **Profile** getpp
- **Group** add kick promote demote link revoke mute unmute lock unlock setname setdesc admins groupinfo hidetag tagall recap poll gcpp jail unjail jailed
- **Admin** antilink antilinkgc warn resetwarn delete welcome
- **Games** rps dice flip 8ball slots guess math ttt hangman top
- **Economy** bal daily work gamble give rob
- **Interaction (GIFs)** hug cuddle pat wave wink smile dance sad laugh tickle shrug simp kill slap punch boot bite poke bonk kiss
- **Fun** truth dare wyr roast rate ship flirt/rizz trivia joke fact
- **Tools / Utility** time uptime choose password base64 reverse count · afk calc remind translate weather define lyrics qr shorten
- **Pairing** pair unpair pairlist pairing
- **Owner** vv (alias `cute`: reveal view-once in chat) · vv2 (alias `damn`: silently send it to your DM) · creategc gclink d sleep wake addsubowner/sudo delsubowner setprefix setprofilepic setbio voicereply setvoice mode ban unban broadcast autoread autotyping autoreact autoclaim

### Behaviours worth knowing
- **Human-like chat:** in DMs the bot answers like a person (remembers the last messages per chat, affinity level per person). In groups it replies only when tagged, replied to, or called by name; turn on with `.chatbot on`. Needs `ANTHROPIC_API_KEY`.
- **Voice replies:** `.voicereply on` makes it answer with a voice note; `.setvoice en-GB` changes the voice language.
- **Romantic mode:** pet names (baby, babe, mama...) aimed at the bot get a "yes mama" style reply + a heart sticker.
- **Friends list:** `.friend @user` makes the bot warm with that person; everyone else gets blunt/nonchalant.
- **Protect:** `.protect @user` makes someone immune to kick, jail, roast and rob.
- **Auto-claim:** `.autoclaim on` → when a card bot drops "First to type .claim #ID keeps it", the bot types `.claim #ID` for you.
- **Interaction GIFs:** animated GIFs from nekos.best / waifu.pics, captioned like "@you takes out @them".
- **Owner detection:** group senders arrive as `@lid` IDs; the handler resolves them to phone numbers before checking owner/sudo.

## 5. Adding your own command

Create `plugins/hello.js`:
```js
module.exports = [
  { name: 'hello', category: 'FUN', run: ctx => ctx.reply('hi ' + ctx.pushName) }
];
```
Flags: `ownerOnly`, `groupOnly`, `adminOnly`, `botAdminOnly`, `aliases: []`, `menu: false`.
`ctx` gives you `reply, send, react, sock, jid, sender, isOwner, isAdmin, args, q, quoted, mentioned, getTarget(), getMedia(), db`.
A plugin can also export `{ commands, hooks }`; hooks run on every message (return `true` to stop processing).
New category? Add it to `ORDER` in `plugins/general.js` so it shows in the menu.

## 6. Troubleshooting
- **Railway "500 logs/sec" rate limit:** Baileys logging is silenced (`pino level: silent`). Don't turn it back on.
- **`.play` / `.dl` fail:** they need `yt-dlp` (included in the Dockerfile, not on a bare local machine). Sites change often, update with `yt-dlp -U` or redeploy.
- **Pairing code never arrives:** number must be digits only with country code; the number must already have WhatsApp; wait a minute and retry.
- **Logged out after deploy:** you have no volume; see Deploy step 3.
- **Using another Baileys fork (e.g. itsliaaa):** set `BAILEYS_PKG=<package name>` and swap the dependency in `package.json`. Only `lib/baileys.js` imports it.
- Reminders (`.remind`) and running games live in memory and reset on restart.
