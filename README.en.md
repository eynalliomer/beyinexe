# beyinexe

**Shared, persistent session memory for your AI assistants.** · [Türkçe](README.md)

You start a task with one assistant; the next day you open another assistant or switch computers, and you explain again
what you did, what you decided and why, and where you left off. beyinexe removes that:

- **At session start** it gives the assistant a short opening packet: the active project's status, what the last session
  said comes next, warnings, pending items, recent decisions (~1–2k tokens).
- **When the work is done** the assistant writes what was done, which decisions were made and why, where it got stuck and
  what comes next; beyinexe files it in the right place in your vault.
- Memory lives **in your own folder as plain Markdown**; open it with Obsidian or any editor. No hidden database.
- The vault is a git repository; optionally it **syncs automatically** with a private remote, so another computer has the same memory.

Start something in Claude Code, continue in Codex where you left off.

> Code, default folder names and messages are in Turkish (the project's first audience). Existing vaults keep their own
> folder names; everything is configurable in `beyinexe.json`.

## How it works

```
assistant starts ──► hook ──► (pull) ──► beyinexe: "where were we" packet ──► assistant works
                                                                                 │
your vault (Markdown + git) ◄── beyinexe: record + decision (one commit each) ◄── oturumu_kapat / karar_yaz
        └──► (push in the background)
```

- An **MCP server** exposes three tools: `baglam_getir` (get context), `oturumu_kapat` (close session), `karar_yaz` (record decision).
- **Hooks** (Claude Code, Codex) deliver the packet automatically at session start. When there is no record yet and
  3 files changed or a commit was made, they stop the assistant **once** per session to have it write the record; if
  work continues after the record, they remind it (without stopping) to update it. If a session still ends without a
  record, they leave a draft listing its commits and changed files.
- The project is detected from your working folder: a project folder in the vault, or a code repository you map in the settings.

## Safety rules (enforced in code)

- **Protected zones:** it cannot write to personal/journal folders; it cannot change an existing decision (it only adds new
  decisions and index lines); it cannot delete from the raw-data folder. There is no delete command at all.
- **Secret scan:** if text to be written or pushed looks like an API key or private key, it stops.
- **Every write is its own commit** (`beyinexe: …`). Undo any of them with `beyinexe geri-al --sha <commit>`; other commits are never touched.
- Sync stops on conflicts without losing anything or leaving half-done work; files over 50 MB are not pushed.
- If it breaks, or the vault (e.g. an external drive) is not mounted, it steps aside silently; your assistant session still opens.
- Optional **shadow mode** (`--golge`): beyinexe writes only into `.beyinexe/golge/` (outside git); see what it would write with `beyinexe golge-rapor`.

## Support

| | macOS | Windows |
|---|---|---|
| Claude Code (MCP + hooks) | ✅ | ✅ |
| Codex (MCP + hooks) | ✅ | ✅ |
| Cursor / Grok Build (MCP) | ✅ | ✅ |
| Hermes (MCP, manual setup) | ✅ | ✅ |
| ChatGPT / Claude web chat | ❌ (cannot reach a local MCP server) | ❌ |

Every ✅ was tried in real sessions. Plus 152 automated tests (temporary vaults, temporary git and remote repositories).

## Install

Requirements: **Node.js 24+**, **git**, at least one client (Claude Code, Codex, Cursor…).

```bash
git clone https://github.com/eynalliomer/beyinexe.git
cd beyinexe
npm install
node bin/beyinexe.ts kur --kasa ~/beyin --dene   # preview, writes nothing
node bin/beyinexe.ts kur --kasa ~/beyin          # install
```

Windows (PowerShell): `node bin\beyinexe.ts kur --kasa $HOME\beyin --dene`, then without `--dene`.

**If you already have an Obsidian vault**, point `--kasa` at it. beyinexe does not add template folders; it recognises your
layout (project folder, a memory file such as `MEMORY.md`, journal/personal folders become protected zones), appends a
marked section to your `CLAUDE.md` (after backing it up) and does not commit your existing notes on its own.

**Cloud sync:** create a private git repository (e.g. a private GitHub repo) and pass it at install time:
`node bin/beyinexe.ts kur --kasa ~/beyin --uzak git@github.com:<user>/beyin.git`. The vault is pulled at session start and
pushed in the background at session end (and after `oturumu_kapat`). Manually: `node bin/beyinexe.ts esitle --kasa ~/beyin`.
In an adopted (existing) vault, sync only pushes files already tracked by git; if you want your existing notes in the cloud
too, add them once yourself (`git add <files>` + `git commit`).

`kur` (install) never overwrites existing files; it merges settings files and keeps a `.beyinexe-yedek` backup before the first change:

1. Creates the vault (template for an empty folder) or adopts an existing one; makes it a git repository.
2. Registers the MCP server with the clients it finds: Claude Code (`claude mcp add`), Codex (`codex mcp add`), Cursor (`~/.cursor/mcp.json`).
3. Adds hooks to `~/.claude/settings.json` and `~/.codex/hooks.json`.
4. Prints the manual steps: MCP settings for Hermes; **trusting the hooks in Codex** (run `codex` → `/hooks`, or
   Settings → Hooks in the desktop app).

Then restart your assistant and in the first session tell it **"get to know me and set up my projects"**: it asks a few
short questions, creates your projects under `projeler/` and writes the first record. (`ornek-proje` is just an example.)

Notes:
- If the `claude` or `codex` command is not found, `kur` says so and prints the `mcp add` command to run yourself.
- Hooks and MCP registrations contain the **full paths** of `node`, this repository folder and the vault. If you move the
  repo or the vault, or change Node, run `node bin/beyinexe.ts kur --kasa <vault> --guncelle` (kur tells you when needed).
- Session record file names include the computer name (`2026-12-05-0930-<computer>-<id>.md`); keep that in mind if you share the vault.

### Installing with your assistant

You can paste this into Claude Code or Codex (the assistant runs the commands with your approval):

```text
Clone https://github.com/eynalliomer/beyinexe and follow the Install section of its README.
My vault: ~/beyin (create it if missing). Show me the `kur --dene` output first; if I approve, run the real install,
then tell me the manual steps one by one.
```

## Vault layout (new vault)

```
beyin/
├── CLAUDE.md          assistant rules (single source) · AGENTS.md points to it
├── hafiza.md          short working memory (keep under 100 lines)
├── beyinexe.json      folder roles, protected zones, repo → project mapping, time zone, sync
├── projeler/<name>/   INDEX.md (status: aktif|beklemede|bitti) + CLAUDE.md (short "## Durum")
├── kararlar/          general decisions, append-only
├── notlar/  gelen/  ham/  kisisel/
└── oturumlar/YYYY-MM/ session records written by beyinexe
```

`beyinexe.json`: map a code repository to a project with `"repolar": { "repo-folder-name": "project-name" }`; time zone with
`"saatDilimi": "Europe/Berlin"` (defaults to the system's); sync with `"esitleme": true`. If your vault has its own
front matter rules, set them for notes the engine writes with `"onBilgi": { "yazar": "claude", "oturumTuru": "conversation" }` (defaults: `beyinexe` / `oturum`).
If your own script commits the vault automatically, list the subject prefixes of those commits with
`"otomatikCommitler": ["backup:"]`: they are not counted as work commits and are not listed in drafts.

For scripted, non-interactive runs of your assistant, set `BEYINEXE_KAPALI=1` in the environment: the hooks stay
silent (no packet, no stop, no draft).

**Updating:** `git pull` + `npm ci`, then run the installer again (`node bin/beyinexe.ts kur --kasa <your vault>`); it
adds missing hooks (such as the `Stop` hook introduced in 0.2.0) without duplicating existing ones. Codex needs the
hooks re-approved with `/hooks`.

## Commands

```
beyinexe kur          vault + MCP + hooks          beyinexe esitle        sync with the remote
beyinexe baglam       opening packet               beyinexe saglik        settings and git status
beyinexe kapat        session record               beyinexe geri-al       undo a beyinexe commit
beyinexe karar        decision record              beyinexe golge-rapor   writes made in shadow mode
beyinexe kanca        client hook (added by kur; no need to run by hand)
```

Everything runs from the repository folder as `node bin/beyinexe.ts <command> --kasa <vault>` (or set `BEYINEXE_KASA`).
The examples below are shortened to `beyinexe`.

Normally the assistant does this through the MCP tools; by hand:
- The **session id** is on the first line of the opening packet: `beyinexe açılış paketi · oturum 23f286ba1c1b`.
- **Close:** `beyinexe kapat --kimlik 23f286ba1c1b --girdi record.json` (or `--girdi -` for stdin). JSON:
  `{"yapilan": "what was done", "kararlar": [{"karar": "…", "neden": "why", "kapsam": "proje"}], "takilan": "where stuck", "siradaki": "next"}`.
  Decisions go into the session record and also into decision files (project: `projeler/<name>/process/kararlar.md`,
  general: `kararlar/`). Only `siradaki` is required: an empty `yapilan` is summarised from commits and changed files.
  Calling again with the same id updates the same record; fields you leave empty are kept and decisions accumulate.
- **Single decision:** `beyinexe karar --karar "…" --neden "…" --kapsam proje|genel [--proje <name>]`.

## Uninstall

`claude mcp remove beyinexe -s user` · `codex mcp remove beyinexe` · remove the `beyinexe` entry from `~/.cursor/mcp.json` ·
remove hooks whose command contains `beyinexe` from `~/.claude/settings.json` and `~/.codex/hooks.json` (backups end in
`.beyinexe-yedek`). Your vault stays as it is.

## Development

```bash
npm test          # node --test, runs TypeScript without a build step
npm run typecheck
```

License: [MIT](LICENSE)
