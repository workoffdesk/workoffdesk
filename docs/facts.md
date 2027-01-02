# Facts

Every sentence in the READMEs and `docs/guide/` must be backed by a line here, and every line here names
where it was checked. A pull request that adds a claim to the docs adds or updates its fact here.
Checked against the source on 2026-10-07 unless a line says otherwise.

## Install and run

- The service runs on macOS only: it is installed as a launchd agent. (`apps/server/src/commands/install.ts`, `apps/server/src/ops/doctor.ts`)
- It needs Node 22.13 or later (`MIN_NODE`), tmux 3.3 or later (`MIN_TMUX`), and Claude Code, found in
  `~/.local/bin` or on `PATH`. (`apps/server/src/system/node.ts`, `apps/server/src/ops/doctor.ts`, `apps/server/src/http/serve.ts` `resolveClaude`)
- `install.sh` installs tmux and Node from Homebrew when they are missing, installs the npm package, runs
  `workoffdesk doctor`, and never calls `sudo`. It stops on anything but macOS and without Homebrew. Run in
  a terminal on a Mac with no `config.json` yet, it goes on to `workoffdesk setup --web`; otherwise it prints
  the commands. (`install.sh`, `apps/server/tests/integration/install.sh.test.ts`)
- Commands: `setup [--web]`, `serve`, `doctor`, `status --json`, `activity --json`, `push <title> <body>`, `start`, `stop`, `restart`, `claude [--resume <id>]`,
  `attach [id]`, `install`, `deploy <build folder>`, `rollback`; `--version` prints the installed version.
  (`apps/server/src/cli.ts`)
- `workoffdesk push <title> <body>` sends a plain message to every registered iPhone app device and browser
  subscription, with no session behind it: no cooldown, and not held back by a screen showing a session.
  (`apps/server/src/commands/push.ts`, `apps/server/src/notify/push.ts` `announce`, `apps/server/tests/unit/notify/push.test.ts`)
- `setup --web` serves the setup in the browser from a second server on `127.0.0.1` at a free port, opens it,
  and prints its address. It answers only requests that carry the token from that address's fragment, name
  `127.0.0.1:<port>` as the host, and, for a change, come from that page; it ends when the page says done,
  on Ctrl-C, or after 30 minutes unused. Its steps: the checks, the account (the same rules as `setup`), the
  address (Tailscale's `https://<name>.ts.net` with `tailscale serve --bg <port>`, a Cloudflare tunnel there
  is, or one typed), the service (what `install` writes, started, and waited for up to 30 seconds), then the
  address as a QR code. (`apps/server/src/commands/wizard/server.ts`, `apps/server/src/commands/setupWeb.ts`,
  `apps/server/tests/integration/commands/wizard/server.test.ts`)
- `start` loads the service's launchd agent (or starts it when loaded) and waits up to 30 seconds for it to
  answer; `stop` unloads it, so it stays stopped until the next login or `start`; `restart` asks it to stop
  with SIGTERM, waits up to 12 seconds, and starts it again. (`apps/server/src/ops/service.ts`, `apps/server/src/commands/service.ts`)
- `status --json` prints the checks, the version and build, the releases, the service's home and address, whether
  it runs, and the newest 20 warnings and errors in its log. (`apps/server/src/commands/status.ts`,
  `apps/server/tests/unit/cli.test.ts`)
- Everything lives in `~/.workoffdesk` (`WORKOFFDESK_HOME` moves it), created with mode 700.
  (`apps/server/src/system/paths.ts`)
- `setup` asks for a username and a password of at least 12 characters and writes `config.json`; running
  it again replaces the password and signs every device out. (`apps/server/src/commands/setup.ts`)
- `setup` and a passing `doctor` print the address as a QR code when it is HTTPS. (`apps/server/src/commands/common.ts` `showQr`,
  `apps/server/src/commands/qr.ts`)
- `doctor` checks macOS, Node, tmux, Claude Code, Codex (which never fails, being optional), setup, the service on its port (and that it runs the
  same version as the command), the address, idle sleep and the iPhone push key, prints what to do for
  each failure, and exits 1 if any fails. (`apps/server/src/ops/doctor.ts`)
- `install` writes the launchd agent and `~/.local/bin/workoffdesk`, starts nothing, and prints the
  commands to run; with `--tunnel <name>` it also writes a launchd agent and `cloudflared.yml` for an
  existing Cloudflare tunnel, and never touches `~/.cloudflared/config.yml`. (`apps/server/src/commands/install.ts`)
- The server listens on `127.0.0.1` only. (`apps/server/src/commands/serve.ts`)
- `serve` runs the server in the terminal it is started from; the launchd agent `install` writes runs the same
  command. (`apps/server/src/commands/serve.ts`, `apps/server/src/commands/install.ts`)
- `--help`, `-h`, `help` and no command at all print every command with one line on what it does, in the
  language of `LC_ALL`, `LC_MESSAGES` or `LANG` (else the system's), and exit 0; a command that does not
  exist prints the same list to stderr and exits 1.
  (`apps/server/src/cli.ts` `helpText`, `apps/server/src/system/messages.ts` `cli.help`)
- workoffdesk has no account and no service of its own: the only server is the one on your Mac, and the
  phone reaches it over whatever HTTPS path you put in front. The server's only
  outbound connections are web push to the browser's push service, APNs for the iPhone app, and the relay an
  iPhone app published for others names, for that app's notifications; `doctor` also asks your own address for
  `/healthz`. (`apps/server/src/notify/push.ts`, `apps/server/src/notify/apns.ts`, `apps/server/src/ops/doctor.ts`)
- While the service runs it keeps the Mac from idle sleep with `caffeinate -i -w <pid>`: the display still
  sleeps, closing the lid still sleeps the Mac, and the assertion ends with the service. `"preventSleep": false`
  turns it off. (`apps/server/src/ops/awake.ts`, `apps/server/tests/unit/ops/awake.test.ts`)

## Upgrade

- `deploy` copies a build folder into `releases/`, smoke-tests it, switches `app` to it and restarts the
  service; a build whose `dist` was not built for its `package.json` version is refused; one that does not
  report its version on `/healthz` within 30 seconds is switched back; the newest 3 releases are kept.
  `rollback` goes back to the release before. (`apps/server/src/ops/release.ts`)

## This Mac

- Settings → This Mac, in the web app and the iPhone app, shows the checks `doctor` runs (in the phone's
  language), the version, the build's commit, when the release began serving, the releases kept, and the
  newest 50 different warnings and errors in `logs/workoffdesk.log` and `.1`, one that came again said once with
  how many times, each opening to its latest detail.
  (`apps/server/src/http/routes/mac.ts`, `ops/report.ts`, `ops/problems.ts`, `apps/web/src/pages/Mac.tsx`,
  `apps/mobile/src/app/mac.tsx`)
- Restart and Roll back on that page are done by the `workoffdesk` command the service runs, started apart from
  it so it outlives the restart; the page waits up to 60 seconds for the service to say how it ended. Both
  are refused when the service was not started by launchd, while one is running, and a rollback when the
  release before is no longer the one the page named. Restarting does not end sessions.
  (`apps/server/src/http/routes/mac.ts`, `apps/server/src/ops/lastOp.ts`, `libs/client/src/mac/macPage.ts`,
  `apps/server/tests/integration/http/routes/mac.test.ts`)
- When the Mac has more than one Claude account (a config dir of its own each, picked by `CLAUDE_CONFIG_DIR`,
  found as `~/.claude` and the dirs in `~` and `~/.config` holding a signed-in `.claude.json`), This Mac lists them,
  each with its folder and what its sessions last reported of the 5-hour and 7-day limits. The one picked runs the
  sessions started from the phone or the web, new and continued; running sessions keep theirs until moved, and one taken over
  from a terminal keeps that terminal's. Only an account signed in, through Claude Code's first run, and sharing
  `~/.claude/projects` can be picked; one that is not says why. (`apps/server/src/agents/claude/accounts.ts`,
  `apps/server/src/sessions/machine/accounts.ts` `accountInUse`, `apps/server/src/http/routes/claude.ts`, `libs/client/src/mac/usage.ts` `accountLine`,
  `docs/design/2026-10-08-claude-accounts.md`, `apps/server/tests/unit/agents/claude/accounts.test.ts`)
- Open Claude sessions on another account than the one picked can be moved to it, from This Mac, the menu bar
  app, or `workoffdesk account move` (`use <email|folder> --move` picks and moves). Each moves between turns:
  when it is idle with nothing it was sent still waiting, being pasted or queued in Claude; one working moves
  once it is idle. Moving quits its Claude (SIGTERM, waiting up to 5 s) and starts it again in the same pane
  resuming the same conversation on the account in use; a message sent meanwhile waits for it. A conversation started on
  another account is asked about by Claude Code (exit, change login, or copy it to this account); a moved session
  answers it with the copy and its confirmation, looked for for 30 s after the start, and goes on in the copy, under a
  new Claude session id, while the original stays with the account that started it (`apps/server/src/agents/claude/screen/accountCopy.ts`).
  The session keeps the name it had and gives it the copy with `/rename`, over the one Claude gives a copy (its first
  prompt and "(Branch)") (`apps/server/src/sessions/machine/lifecycle.ts` `moveClaude`; tested in
  `apps/server/tests/integration/sessions/machine.moves.test.ts`).
  A name Claude Code gives a copy of a conversation (one ending in "(Branch)" or "(Branch N)", or "Branched session") is
  never shown or kept as a name: a copy, whose records name the conversation it was copied from, goes by that one's name,
  over copies of copies, in the list of sessions here and in the list of conversations on the Mac
  (`apps/server/src/system/copyName.ts`, `apps/server/src/agents/claude/transcript/transcripts.ts` `originalName`,
  `apps/server/src/sessions/machine/naming.ts` `shown`; tested in
  `apps/server/tests/unit/agents/claude/transcript/transcripts.test.ts` and
  `apps/server/tests/integration/sessions/machine.naming.test.ts`). A session
  started from a terminal is not moved by this (only by its own limit note, below), and a move is refused before any account is picked. The mark to move
  is kept in the store across restarts. (`apps/server/src/sessions/machine/moves.ts`,
  `apps/server/src/sessions/machine/lifecycle.ts` `moveClaude`, `apps/server/src/sessions/control.ts`,
  `apps/server/src/commands/account.ts`, `apps/server/src/http/routes/claude.ts`, `libs/client/src/mac/macPage.ts`,
  `apps/mac/Sources/WorkOffDeskKit/Accounts.swift`, `docs/design/2026-10-09-move-sessions-to-account.md`,
  `apps/server/tests/integration/sessions/machine.moves.test.ts`)
- One session alone can be moved to an account named, the account in use and the other sessions left as they are:
  `workoffdesk account use <email|folder> --this`, run inside a session (it reads `WORKOFFDESK_SESSION`), moves that
  session once its reply is done, the same way as above. The account must be one that can be picked; one signed out
  by the time the turn is over leaves the session where it is. Moving the open sessions to the account in use later
  moves it back with the others, and takes over a move to its own account still waiting. (`apps/server/src/sessions/machine/moves.ts`
  `moveThis`, `apps/server/src/sessions/control.ts`, `apps/server/src/commands/account.ts`; tested in
  `apps/server/tests/integration/sessions/machine.moves.test.ts` and `apps/server/tests/integration/sessions/control.test.ts`)
  The phone and the web ask the same when going on on another account: their sheet chooses between **this session
  only** (the default; `POST /api/m/local/sessions/<id>/move` with `to`) and **all sessions** (the account picked for the
  Mac, then every open session moved), its note saying which. (`libs/client/src/sessions/moveAccount.ts`,
  `apps/mobile/src/components/MoveAccount.tsx`, `apps/web/src/components/MoveAccount.tsx`; tested in
  `libs/client/tests/sessions/moveAccount.test.ts`, `apps/server/tests/integration/http/app.claude.test.ts` and
  `apps/server/tests/e2e/chat.spec.ts`)
- A reply a usage limit stopped is read from Claude Code's transcript (`isApiErrorMessage` with
  `error: "rate_limit"`) as a limit, and says so. With another account that can be picked, the phone and the web
  offer to go on on it, from the note or when a message is typed while stopped: the account is picked, this
  session moves to it at once (`POST /api/m/local/sessions/:id/move`), one started from a terminal too, then the
  other open sessions (`PUT /api/claude/account`, `POST /api/claude/account/move`), and "continue" or the typed
  message is sent only once the session runs on that account. A Claude in a terminal on the Mac holding the same
  conversation is quit first; while one there is at work or asking, or when this session cannot move (its Claude
  not running, its folder gone, not at its prompt, its Claude not quitting), the move is refused and the list says
  why. When it was refused for something at work, the list offers to switch now, interrupting it (`when: "now"`),
  or once it stops (`when: "free"`: marked `moving`, moved once its turn is over and no Claude on the Mac holding
  the conversation is at work). The same list opens from the session's menu as **Switch Claude account**, and then
  nothing is sent once moved. With no other account the note says how to sign in to one.
  (`apps/server/src/agents/claude/transcript/chat.ts`, `libs/client/src/sessions/moveAccount.ts`,
  `apps/server/src/sessions/machine/moves.ts` `moveThis`, `apps/server/src/sessions/machine/lifecycle.ts` `quitOnMac`,
  `apps/server/src/sessions/machine/lifecycle.ts` `moveClaude`, `docs/design/2026-10-09-limit-folder-loading-commands.md`,
  `docs/design/2026-10-12-move-this-session.md`, `docs/design/2026-10-12-move-now-or-when-free.md`,
  `libs/client/tests/sessions/moveAccount.test.ts`, `apps/server/tests/integration/sessions/machine.moves.test.ts`,
  `apps/server/tests/e2e/chat.spec.ts`)
- The bar that says a conversation is also open in a terminal on the Mac has **Quit it on the Mac**
  (`POST /api/m/local/sessions/:id/quit-on-mac`): each Claude there holding it is quit and that terminal told where
  the conversation went. One at work or asking is quit only once confirmed (`force`), and the bar goes once none is
  left. (`apps/server/src/sessions/machine/lifecycle.ts` `quitOthersOnMac`, `libs/client/src/sessions/quitOnMac.ts`,
  `libs/client/tests/sessions/quitOnMac.test.ts`, `docs/design/2026-10-12-move-now-or-when-free.md`)
- A conversation whose folder is no longer a directory is marked `folderGone` in the recent lists; the phone and
  the web say so and offer no way to go on with it, and a request that comes anyway is refused with `folder-gone`.
  (`apps/server/src/http/routes/claude.ts`, `libs/client/src/sessions/newSession.ts` `pickUpOf`,
  `apps/server/tests/integration/http/app.claude.test.ts`, `apps/server/tests/e2e/sessions.spec.ts`)
- A conversation opened from the Mac's list that cannot learn what the Mac says of it (no network) says so
  and asks again every 3 seconds; going on with it is offered once the Mac answers.
  (`libs/react/src/macConversation.ts`, `apps/server/tests/e2e/sessions.spec.ts`)
- A Claude conversation's time in the lists is when its last message was said, by the person or Claude, read
  from the transcript; what Claude Code writes when nothing is said (a recap while away, the title and mode
  when it is opened) does not move it. A transcript whose messages carry no time falls back to when the file
  was written. (`apps/server/src/agents/claude/transcript/transcripts.ts`,
  `apps/server/tests/unit/agents/claude/transcript/transcripts.test.ts`)
- A Claude conversation's folder is the one it last ran in: resumed in another folder, it is listed, judged and
  picked up there, and a `cd` into a folder inside it does not change it. The folders offered to start a session
  in leave out recent ones that are gone. (`apps/server/src/agents/claude/transcript/transcripts.ts`,
  `docs/design/2026-10-10-conversation-folder.md`,
  `apps/server/tests/unit/agents/claude/transcript/transcripts.test.ts`,
  `apps/server/tests/integration/http/app.claude.test.ts`)
- The menu bar app (`apps/mac`, macOS 13 or later) runs `workoffdesk status --json` when its menu opens and
  every minute, and `start`, `stop` and `restart` when asked; opened, or opened again while it runs, it runs
  `start` when the status read then says the service is stopped (`docs/design/2027-01-02-open-the-app-to-start.md`). It finds the command in `~/.local/bin`, then
  `/opt/homebrew/bin` and `/usr/local/bin`. Its icon shows running, a problem, or stopped; while running, it is
  the app's mark, with a bar across its screen while any session is working or compacting, followed through
  `workoffdesk activity --json` (`docs/design/2026-10-11-menu-bar-working.md`); the menu shows
  the failed checks with their fixes (copied on a click), the three newest errors of the last day, the address as a QR code,
  Open in Browser, Open Logs Folder, Open at Login; with two or more Claude accounts and the service running,
  the accounts (`workoffdesk account --json`), a click picking one, and moving the open sessions to it.
  `apps/mac/scripts/build-app.sh` builds it as
  `WorkOffDesk.app`, with the iPhone app's icon, signed ad hoc for this Mac only; `apps/mac/scripts/release-mac.sh`
  builds it for arm64 and x86_64, signs it with a Developer ID and the hardened runtime, and notarizes and staples
  it in `WorkOffDesk-<version>.dmg` (`docs/design/2027-01-02-mac-app-dmg.md`). (`apps/mac/Sources`, `apps/mac/Tests`)

## Security

- One user per install. Passwords are stored as scrypt hashes; passkeys (WebAuthn) can be added after
  signing in. (`apps/server/src/http/auth/password.ts`, `routes/auth.ts`)
- Five failed sign-ins from one address within 15 minutes lock that address for 15 minutes; twenty from
  anywhere within an hour lock sign-in for an hour. Attempts go to `logs/audit.log`. (`apps/server/src/http/auth/lockout.ts`)
- A sign-in lasts 30 days; signed-in devices are listed in Settings and can be revoked.
  (`apps/server/src/http/auth/sessions.ts`, `auth/guard.ts`)
- Requests that change anything, and every WebSocket, must come from the configured origin or one of
  `extraOrigins`, which must be `https://`. A passkey is made and checked for the address the page is on: an
  extra address shares `rpId` when its host is under it, and otherwise uses its own hostname.
  (`apps/server/src/http/app.ts`, `apps/server/src/system/config.ts` `sites`, `apps/server/src/http/auth/guard.ts` `siteOf`)
- The iPhone app learns every address of the Mac (the origin and `extraOrigins`, `https://` only) from
  `/api/addresses` and keeps them under the one account. It goes to the one that answered first, asks them all
  again on coming back to the foreground and when a request gets no answer, and starts on the one used last.
  Another account of the same user at one of those addresses is folded into it. Its JS updates still come from
  the address it signed in to. (`apps/server/src/http/routes/auth.ts`, `libs/client/src/base/route.ts`,
  `libs/client/src/demo/account.ts` `foldAccounts`, `apps/mobile/src/client.ts`, `libs/client/tests/base/route.test.ts`)
- The Content Security Policy loads everything from the site itself (images also from `data:`) and forbids
  framing the page. Images from the web in Claude's replies are shown as a "Web image" link with the host,
  never loaded. The server does not trust `X-Forwarded-*` headers (`trustProxy: false`).
  (`apps/server/src/http/app.ts` `CSP`, `apps/web/src/components/turn/Reply.tsx`)

## Remote access

- Cloudflare terminates TLS at its edge: it keeps one connection with the visitor and another with the
  origin. (Cloudflare docs, SSL/TLS encryption modes, read 2026-10-07)
- A Cloudflare tunnel makes outbound connections only; no inbound port is opened. (Cloudflare docs,
  Connect networks, read 2026-10-07)
- `tailscale serve --bg <port>` serves a local port over HTTPS to devices on the tailnet, with a
  certificate for the machine's tailnet name; Tailscale's docs do not say whether WebSockets pass
  through. It needs HTTPS certificates turned on for the tailnet; `tailscale serve reset` turns it off; only
  devices in the tailnet, and people the machine is shared with, can reach it. (Tailscale docs, Serve and
  `tailscale serve` command, read 2026-10-07; `tailscale serve --help` 1.102.3)
- `cloudflared tunnel --url http://127.0.0.1:<port>` opens a quick tunnel without a domain or an account and
  prints a new `https://<words>.trycloudflare.com` address on each start; it carried a page and a WebSocket,
  and the address answered about a minute after it was printed. With `~/.cloudflared/config.yml` present it
  took that file's ingress rules and the address answered 404; with `--config` naming an empty file it served
  the URL. Behind a proxy that blocked QUIC it logged `failed to dial to edge with quic` until given
  `--protocol http2`. (Tried with cloudflared 2026.3.0, 2026-10-10)
- The tailnet address `https://<machine>.<tailnet>.ts.net` is Tailscale's, so no domain is needed.
  (Tailscale docs, Serve, read 2026-10-07)
- `setup --origin` asks for the password again and clears every sign-in; it keeps the passkey relying party
  only when the address is unchanged. The service reads `config.json` when it starts.
  (`apps/server/src/commands/setup.ts`, `apps/server/src/commands/common.ts` `configForSetup`,
  `apps/server/src/commands/serve.ts`)
- The address a sign-in is counted against is the `CF-Connecting-IP` header when there is one, else the
  connection's. Caddy's `header_up` sets a header on the request it forwards, replacing the visitor's.
  (`apps/server/src/http/auth/guard.ts` `clientIp`; Caddy docs, reverse_proxy)
- Caddy's `reverse_proxy` gets a certificate on its own and passes WebSockets through; nginx needs the
  `Upgrade` and `Connection` headers forwarded. (Caddy docs, reverse_proxy; nginx docs, WebSocket proxying)
- Browsers offer passkeys (WebAuthn) and web push only in a secure context: HTTPS, or `localhost`.
  (W3C WebAuthn and Push API specs)
- The sign-in cookie is `HttpOnly`, `SameSite=Strict`, and `Secure` on an HTTPS origin.
  (`apps/server/src/http/auth/guard.ts` `sessionCookie`)

## Sessions

- Each session is a tmux session on a socket of the service's own; closing the page, locking the phone or
  restarting the service does not end it. (`apps/server/src/system/paths.ts` `tmuxSocketFor`, `apps/server/src/sessions/machine/lifecycle.ts`)
- `workoffdesk attach` joins a session from the Mac's terminal; `workoffdesk claude` and `workoffdesk codex`
  start a Claude or Codex session in the current folder and join it. (`apps/server/src/commands/attach.ts`, `apps/server/src/commands/open.ts`)
- `workoffdesk attach` without an id lists the running sessions, then the ended ones with a conversation, latest
  first, each on one line of the window: all the running ones, and as many ended ones as fit above the question, with
  how many more there are; `workoffdesk attach --all`, or output that is not a terminal, lists every one.
  (`apps/server/src/commands/attach.ts` `pickerLines`) An ended one picked goes on with its conversation the way the phone's **Continue this conversation** does,
  through the server, and is joined. (`apps/server/src/commands/attach.ts` `attachChoices`, `apps/server/src/sessions/control.ts` `askToGoOn`)
- In a Mac terminal attached to a session, the wheel scrolls back; a drag, double click or triple click selects,
  copies what it selected and leaves it selected; a click lets go of it, back to what the program shows unless
  scrolled back; a key goes to the program. A running tmux server takes the config again when the service
  starts. (`apps/server/src/system/tmux.ts` `TMUX_CONF`, `loadConf`; `apps/server/tests/integration/system/tmux.test.ts`)
- From the phone: start Claude or Codex in a project folder, or pick up a recent Claude or Codex conversation
  from the Mac, read first and taken over on a tap. (`apps/web/src/components/NewSessionSheet.tsx`, e2e `sessions.spec.ts`)
- The project is found by name among the folders used before, or by typing a path (`~/` or `/`), which lists the
  folders in it; only folders inside the Mac user's home are listed, however the path reaches them (`..`, links).
  (`libs/client/src/sessions/projectSearch.ts`, `apps/server/src/system/dirs.ts`, `apps/server/tests/unit/system/dirs.test.ts`)
- Sessions can be renamed; the name is kept on the Mac. (`apps/server/src/system/store.ts`, e2e `sessions.spec.ts`)
- Sessions can be pinned from a row: pinned ones are listed first, with no heading, in a row colour of their own, the
  one pinned last on top. The pin is kept on the Mac and stays through the session ending and being gone on with.
  (`libs/client/src/sessions/sessionListView.ts`, `libs/client/src/sessions/pin.ts`, `apps/web/src/styles.css`,
  `apps/mobile/src/theme.ts`,
  `apps/server/tests/integration/http/app.sessions.test.ts`, `apps/server/tests/integration/sessions/machine.past.test.ts`,
  e2e `sessions.spec.ts`)
- A name given here shows in the list at once, before the Mac answers, and is taken back if the Mac refuses it;
  giving a session the name its agent already has types nothing to it again.
  (`libs/client/src/sessions/rename.ts`, `libs/client/src/sessions/sessionList.ts` `naming`,
  `apps/server/tests/integration/sessions/machine.naming.test.ts`)
- A session is called what it was named here or with Claude Code's `/rename`, whichever came last; else what
  Claude Code (its `ai-title`) or Codex (the thread's name) calls the conversation; else its folder.
  (`apps/server/src/system/store.ts` `shownTitle`, `apps/server/src/journal/ingest.ts` `titleIn`,
  `apps/server/src/sessions/machine/lifecycle.ts` `conversationNamed`)
- A name given here becomes the conversation's name in Claude Code (typed as `/rename` once its prompt is free, or
  given as `--name` when Claude is started) and in Codex (the thread's name). A name is never empty.
  (`apps/server/src/sessions/machine/naming.ts`, `apps/server/tests/integration/sessions/machine.naming.test.ts`,
  `apps/server/tests/integration/sessions/machine.codex.test.ts`)
- When `codex` is installed (in `~/.local/bin` or on `PATH`), a Codex session can be started in a project folder
  too. It runs Codex's own terminal UI against an app server of the service's, which the phone drives; its
  permission requests become cards. Codex's questions are answered at the Mac or with the screen view, and the
  model, effort, `/` list and Rewind are Claude Code's only. (`apps/server/src/http/serve.ts` `resolveCodex`,
  `apps/server/src/agents/codex/`, `docs/design/2026-10-07-codex-sessions.md`)
- A Claude Code conversation open in a terminal on the Mac, outside workoffdesk, can be taken over: Claude quits
  there (SIGTERM, as its own Ctrl-C) and the conversation goes on in a session here. While Claude works or asks
  something on the Mac, it can be taken over once that step is done, or at once. The step is done when its
  transcript says the turn is over, though Claude Code still calls it busy for commands it left running. A
  take-over waited on is kept in `state.json`, and a server started again goes on waiting, up to 12 hours from
  when it was asked for.
  Taken over, it keeps the terminal's environment. A session here whose Claude ended is not the one its
  conversation is open in, so Continue on it, with the conversation open in a terminal, leads to taking it over.
  (`apps/server/src/http/routes/claude.ts` `recentClaude`, `apps/server/tests/unit/http/routes/claude.test.ts`,
  `apps/server/src/sessions/machine/lifecycle.ts` `openOnMac`, `createSession` `takeOver`,
  `apps/server/src/agents/claude/terminals.ts` `openStatus`, `apps/server/src/sessions/machine/takeOvers.ts`, `apps/server/src/sessions/terminalEnv.ts`, `docs/design/2026-10-07-take-over-mac-sessions.md`)
- A Codex thread is open where its lock in `~/.codex/thread-writer-locks` is held: a Codex in a terminal on the
  Mac is taken over the same way, without its environment; one held by an editor or the Codex app cannot be.
  (`apps/server/src/agents/codex/threads.ts`, `apps/server/src/sessions/machine/lifecycle.ts` `resumeCodex`,
  `docs/design/2026-10-08-codex-on-the-mac.md`)
- A Claude or Codex session that leaves tmux (ended here, its agent quit, tmux lost it, the Mac restarted) stays in
  the list as past, its conversation readable from the journal, until it is deleted; going on with it brings it back
  as the same session. A shell session is not kept. (`apps/server/src/sessions/machine.ts` `leave`,
  `apps/server/src/sessions/machine/lifecycle.ts` `revive`, `apps/server/tests/integration/sessions/machine.past.test.ts`,
  `docs/design/2026-10-11-session-history.md`)
- Each listed session carries its `project`: the main folder of the git repository its folder is in, read from the
  `.git` files (a worktree's `commondir`, a bare repository's worktrees too); a submodule, or a `.git` git cannot
  read, is a project of its own folder; none outside git. The list groups by project, or not at all when
  **Session list** is set to **Not grouped** on that device. (`apps/server/src/system/project.ts` `projectOf`,
  `apps/server/tests/unit/system/project.test.ts`, `apps/server/tests/integration/sessions/machine.test.ts`,
  `libs/client/src/settings/choices.ts` `createGroupingChoice`, `libs/client/tests/settings/choices.test.ts`)
- The list shows the sessions that have ended (gone from tmux, or their agent quit) after the running ones, in one
  group of their own, the newest first. (`libs/client/src/sessions/sessionListView.ts` `listView`,
  `libs/client/tests/sessions/sessionListView.test.ts`)
- The ended group is folded to its heading and count unless opened; opening or folding it is kept on that device,
  and a search shows the ended that fit it, folded or not. (`libs/client/src/sessions/sessionListView.ts` `listView`,
  `libs/client/src/settings/choices.ts` `createEndedChoice`, `libs/client/tests/sessions/sessionListView.test.ts`,
  `libs/client/tests/settings/choices.test.ts`, `apps/server/tests/e2e/sessions.spec.ts`)
- Claude Code deletes a transcript at startup once it is older than `cleanupPeriodDays`, 30 days unless set; a past
  session whose transcript is gone is refused going on with (`409 conversation-gone`) and can still be read.
  Codex keeps its rollouts under `~/.codex/sessions/`. (`docs/design/2026-10-11-session-history.md`,
  `apps/server/src/sessions/machine/lifecycle.ts` `conversationGone`)
- **Conversations on the Mac** lists every Claude Code transcript and every Codex thread people opened (`cli`,
  `vscode`) that no session here holds, by day, searched by title, folder or last prompt.
  (`apps/server/src/http/routes/codex.ts`, `libs/client/src/sessions/macHistory.ts`,
  `libs/client/tests/sessions/macHistory.test.ts`, e2e `sessions.spec.ts`)
- When a session's conversation is open in a terminal on the Mac as well, the session says so above the
  composer, since two Claudes would each write it. (`apps/server/src/sessions/machine.ts`, `libs/i18n` `alsoOnMac`)

## Chat

- The phone shows the conversation read from Claude Code's transcript, not a terminal.
  (`apps/server/src/agents/claude/transcript/chat.ts`)
- Questions, permission prompts and multi-select questions become cards; the server reads the screen again
  before answering, and answers nothing if the choices changed; Claude's question and plan are answered through
  the `PermissionRequest` hook Claude Code holds open for them, anything else by keys.
  (`apps/server/src/agents/claude/screen/choices.ts`, `apps/server/src/agents/claude/hooks/dialogs.ts`)
- On the phone and the web, an option of a question or a permission prompt is picked with a tap and sent with
  Submit, which names it. An answer that did not go through keeps the card and its pick; one the server did not
  answer may have arrived, and the card offers the screen before trying again. (`apps/mobile/src/components/cards/common.tsx`
  `SubmitPick`, `apps/web/src/components/cards/common.tsx`, `libs/client/src/base/api.ts` `shownIsOver`,
  `libs/client/tests/base/api.test.ts`; checked 2027-01-03) Write your own answer puts the keyboard in the
  composer (`libs/client/src/composer/toWrite.ts`, `libs/client/tests/composer/toWrite.test.ts`; checked 2027-01-03)
- Claude's question, answered or cancelled, is a receipt in the chat of each question and what was picked, read from
  the transcript, saying when and whether it was answered on this device. (`apps/server/src/agents/claude/transcript/chat.ts`,
  `libs/client/src/chat/chatEntries.ts`, `libs/client/tests/chat/chatEntries.test.ts`; checked 2027-01-03)
- Panels opened by slash commands (`/usage`, `/config`, `/model`…) are shown as a card with a close button.
  (`apps/server/src/agents/claude/screen/panel.ts`)
- Messages sent while Claude works go straight into Claude's own queue; while it starts, asks something,
  compacts or has ended, they wait on the Mac, in order. (`apps/server/src/sessions/outbox.ts`)
- Pictures, videos and other files can be sent from the phone, up to 4 GB each, in 8 MB parts.
  (`apps/server/src/uploads/fileUpload.ts`) A message of nothing but pictures is typed into Claude's prompt rather than
  pasted, and Enter pressed once Claude shows it: pasted, Claude Code takes such a message in as the pictures a while
  later and loses the Enter. (`apps/server/src/agents/claude/screen/screen.ts` `send`)
- In the browser, a picture or a file pasted into the composer with nothing to type is added as one, as a
  screenshot copied on the Mac is; a paste that brings text goes in as text. (`libs/client/src/composer/pasted.ts`,
  `apps/web/src/components/Composer.tsx`)
- Uploaded files are deleted after 30 days. (`apps/server/src/uploads/media.ts`)
- Hold to talk uses the browser's own speech recognition; what it hears goes into the message box, and no
  audio is sent to the Mac. (`apps/web/src/voice.ts`, `libs/client/src/composer/talk.ts`)
- Typing `/` lists the slash commands Claude has in that session, read from local files.
  (`apps/server/src/agents/claude/offers/commands.ts`)
- A tool call opened shows what it was asked to do whole (a command, a sub-agent's prompt), up to 4000
  characters, above what it printed, while it runs and after. (`apps/server/src/agents/claude/transcript/chat.ts`,
  `apps/server/src/agents/codex/items.ts`, `apps/server/tests/e2e/chat.spec.ts`)
- A message from another Claude session leads to that session, found by the process Claude Code checked it
  came from, while it runs on the Mac; once it is gone, the button says so. (`apps/server/src/http/routes/claude.ts`,
  `apps/server/tests/integration/http/app.claude.test.ts`, `apps/server/tests/e2e/chat.spec.ts`)
- A sub-agent's call leads to the sub-agent's own conversation, read from the transcript Claude Code keeps beside
  its parent's and found by the call's id, and followed as it is written. (`apps/server/src/http/routes/claude.ts`,
  `apps/server/src/agents/claude/transcript/transcriptFile.ts`, `apps/server/tests/integration/http/routes/claude.test.ts`,
  `apps/server/tests/e2e/chat.spec.ts`)
- A command typed after `!` shows as that command, and what it printed as a note under it.
  (`apps/server/src/agents/claude/transcript/chat.ts`, `apps/server/tests/unit/agents/claude/transcript/chat.test.ts`)
- The interface is English or Chinese, following the phone. (`libs/i18n`)
- Stop, shown in place of send while Claude works and the composer is empty, sends Esc.
  (`apps/web/src/pages/Session.tsx` `onStop`)
- A bar shows Claude's task list progress; another lists the commands and agents Claude runs in the background,
  with Manage beside it, which opens `/tasks`; Read aloud
  uses the browser's `speechSynthesis`; Rewind under the last message sent opens Claude Code's own list of points
  to go back to; Screen shows the Mac's screen as text. (`apps/web/src/components/TaskBar.tsx`,
  `BackgroundBar.tsx`, `turn/Reply.tsx`, `turn/bubbles.tsx`, `libs/i18n` `showScreen`)
- While Claude Code offers to send the tool Claude runs in the foreground to the background (its
  `(ctrl+b to run in background)` line), a bar above the composer names that tool's call, the last one Claude made that has no answer yet, and has
  Run in background, which presses Ctrl+B
  once, and nothing when the offer is gone by then; messages waiting in Claude's queue then go in.
  (`apps/server/src/agents/claude/screen/background.ts`, `apps/server/src/sessions/machine/input.ts` `toBackground`,
  `apps/web/src/components/Outbox.tsx` `ForegroundBar`, `apps/mobile/src/components/cards/bars.tsx`,
  `apps/server/tests/integration/sessions/machine.sending.test.ts`, `libs/client/src/model/chat.ts` `callGoing`,
  `docs/design/2026-10-15-run-in-background.md`)
- The pill under the composer shows the context used and switches model, permission mode and effort by typing
  the command (`/effort high`). (`apps/web/src/components/KeyMenus.tsx`)
- `@` lists the files of the session's folder. (`libs/client/src/composer/slash.ts` `mentionAt`, `apps/server/src/http/routes/chat.ts`)
- Messages held on the Mac can be edited, moved or dropped; those in Claude's own queue cannot.
  (`apps/web/src/components/QueueTray.tsx`)
- While a panel is open, what is sent stays in the composer. (e2e `chat.spec.ts` panel tests)
- While no Mac terminal is attached, the window is 100×50. (`apps/server/src/sessions/machine.ts` `CHAT_SIZE`)
- On the phone, a row's second line starts with its state in its colour (`Sub` in `apps/mobile/src/components/rows.tsx`),
  and something unread is a pink dot at its end; the search field is at the top (`ListBar.tsx`). Sessions waiting for
  you are listed first under Needs you on both (`libs/client/src/sessions/sessionListView.ts`,
  `libs/client/tests/sessions/sessionListView.test.ts`). While the Mac is not heard from, both show a note of when the
  list was last heard from and fade its rows (`ListBar.tsx` `NotReached`, `apps/web/src/pages/Sessions.tsx`), all but those
  with messages sent from the device the Mac has not had, which say how many go once it is reached
  (`libs/client/src/journal/journal.ts` `toGo`, `libs/client/tests/journal/journal.test.ts`). (checked 2027-01-03)
- Sessions can be renamed by swiping a row left or tapping the title; Save is off while the name is empty.
  A row has the session's name and time on its first line (`sess-top`), and its folder and what was said last under them (`sess-sub`); its picture is the mark of the agent it runs, Claude's or Codex's, in that agent's colours (`IconClaude`, `IconCodex` in `apps/web/src/icons.tsx`; `AgentMark` in `apps/mobile/src/components/rows.tsx`); the list marks a session at work with a dot on its picture (`Sessions.tsx` `busy`), and one with something unread, or that needs you, with a red dot (`unread`, `needs-you`), Needs you also with a badge (`sess-badge`); SDK-started conversations are folded under
  Sessions of automated tasks; a recent conversation opens read-only until Continue on the phone, or, while
  it is open in a terminal on the Mac, Take over to the phone. (`apps/web/src/pages/Sessions.tsx`, `NewSessionSheet.tsx`, `libs/i18n`)

## Status and notifications

- A session answered from the phone stops waiting at once: it goes on when allowed or answered, and its turn ends
  when told No. (`apps/server/src/sessions/machine/input.ts` `answered`, `apps/server/tests/unit/sessions/machine.status.test.ts`;
  checked 2027-01-03)
- The server says it is there on the session list's socket every 10 seconds; a list that hears nothing from the
  Mac for 25 seconds says it cannot reach the Mac, keeps showing the list as it last was, faded, and connects again.
  (`apps/server/src/sessions/events.ts` `ALIVE_MS`, `libs/client/src/sessions/sessionList.ts` `LIST_STALE_MS`,
  `libs/client/tests/sessions/sessionList.test.ts`; checked 2027-01-03)

- Claude's state (working, waiting for you, idle) comes from Claude Code hooks, sent over an owner-only Unix
  socket in the service's home. The hooks are passed to each session with `--settings`; your own Claude Code
  settings files are not changed. (`apps/server/src/agents/claude/hooks/hooks.ts`, `apps/server/src/sessions/machine/lifecycle.ts`)
- Web push works from a web app added to the home screen, and notifies when Claude waits for you or finishes a
  turn. (`apps/server/src/notify/push.ts`, `agents/claude/hooks/status.ts` `PushEvent`, `libs/i18n` `pushRemindSub`)
- The iPhone app's notifications need an APNs key of the team that signs the app, named in `apns.json`
  (`teamId`, `keyId`, `keyFile`). A device is tried on Apple's production service, then the sandbox, and kept on
  the one that answered. (`apps/server/src/notify/apns.ts`)
- An iPhone app built with `WORKOFFDESK_IOS_PUSH_RELAY` gives each Mac a 32-byte key of its own and that relay.
  The Mac seals each notification for it with AES-256-GCM and posts the sealed text, the device token, a thread
  id derived from the session with that key, and the words the phone gave for a notification it cannot open;
  the relay sees nothing of what it says. A device with a relay goes through it whether or not the Mac has
  `apns.json`, unless the Mac is that relay. (`apps/server/src/notify/seal.ts`, `apps/server/src/notify/push.ts`,
  `apps/server/tests/unit/notify/seal.test.ts`, `apps/server/tests/unit/notify/push.test.ts`)
- A server relays only when its `apns.json` names `relayTopic`: it then takes `POST /api/push/relay` without a
  sign-in, for that bundle id only, at most 30 a minute per device and 600 in all, and logs neither the device
  nor the sealed text. (`apps/server/src/http/routes/pushRelay.ts`,
  `apps/server/tests/integration/http/routes/pushRelay.test.ts`)
- The extension of such a build opens the sealed text with the key it reads from the shared keychain group; a
  notification it cannot open shows the words it was sent with. (`apps/mobile/plugins/push-extension/NotificationService.swift`,
  `apps/mobile/plugins/withPushExtension.js`)
- An iPhone app built with `WORKOFFDESK_IOS_UPDATE_URL` takes JavaScript updates only from that URL, never from
  the server it is signed in to; built without it, from the server it is signed in to. (`apps/mobile/app.config.ts`,
  `apps/mobile/src/updateSource.ts`, `apps/mobile/tests/updateSource.test.mjs`, `apps/mobile/tests/app.config.test.mjs`)
- The iPhone app shows a screen saying how to update the Mac's workoffdesk when the release its answers name is
  older than `MIN_SERVER`, and blocks nothing when an answer names none. (`libs/client/src/base/release.ts`,
  `apps/mobile/src/MacTooOld.tsx`, `libs/client/tests/base/release.test.ts`)
- A notification tapped in the iPhone app opens its session over the session list, closing whatever was open, and
  moves nothing when that session is already in front. (`apps/mobile/src/openSession.ts`,
  `apps/mobile/src/notifications.ts`, `apps/mobile/tests/openSession.test.mjs`)
- Messages waiting on the Mac are kept in `journal.db` (SQLite) in the service's home. (`apps/server/src/journal/`)

## iPhone app

- The native app is built with your own Apple Developer account: `WORKOFFDESK_IOS_BUNDLE_ID` and
  `WORKOFFDESK_TEAM_ID` choose the bundle id and team. (`apps/mobile/app.config.ts`, `apps/mobile/scripts/release-ios.sh`)
- A server built with the same `WORKOFFDESK_IOS_BUNDLE_ID` serves the app's JavaScript updates; built without
  it, it serves none. (`apps/server/scripts/build-app-update.mjs`)
- The sign-in form offers a demo: `api` and `open` go to a Mac simulated on the phone (`createDemoMac`), with
  three sessions in the app's language; a message is answered by a scripted turn, Esc stops it, sessions start,
  end, rename and pin, and anything else answers 409 with the code `demo`. The demo is not kept as an account;
  signing out leaves it. (`libs/client/src/demo/demoMac.ts`, `libs/client/src/demo/content.ts`,
  `libs/client/src/demo/account.ts`, `apps/mobile/src/client.ts`, `apps/mobile/src/components/LoginForm.tsx`,
  `libs/client/tests/demo/demoMac.test.ts`)
- The app keeps copies of the chats it shows, so they open at once: each session's journal, in a file per Mac
  signed in to, and the Mac conversations read before picking them up. When a file opens, a session idle for 30
  days goes, and so does a Mac conversation not shown for 30 days, or past the 50 shown last. Of a session it keeps
  only the newest 1501 items of the conversation it shows. Settings → Storage shows how much they take, and
  **Clear** deletes them for every Mac; signing out deletes those of that Mac. (`apps/mobile/src/journalStore.ts`,
  `apps/mobile/src/journalFile.ts`, `apps/mobile/src/chatStore.ts`, `libs/client/src/chat/kept.ts`,
  `apps/mobile/src/keptOnPhone.ts`, `apps/mobile/src/client.ts`, `apps/mobile/tests/journalFile.test.mjs`,
  `libs/client/tests/chat/kept.test.ts`)
- A chat opens on its newest turns: a copy more than a page behind the Mac starts over from the newest page,
  rather than catching up page by page. (`apps/server/src/journal/index.ts`, `apps/server/src/http/sessionSocket.ts`,
  `apps/server/src/agents/claude/transcript/transcriptFile.ts`, `apps/server/src/http/routes/codex.ts`,
  `apps/server/tests/unit/journal/index.test.ts`)

## Logs

- `logs/workoffdesk.log` is the server's log (JSON lines, rotated at 10 MB, 3 kept); `logs/server.log` is what
  launchd catches; `logs/audit.log` records sign-ins; `logs/tunnel.log` is cloudflared's.
  (`apps/server/src/system/log.ts`, `apps/server/src/commands/install.ts`)

## Limitations

- macOS only for the service; one user per install; the iPhone app is built by whoever uses it.
- A Claude Code started in a plain Mac terminal is not a workoffdesk session: it shows under recent
  conversations, to be read and taken over, not driven from the phone while it runs there; so does a Codex.
  Codex threads under another `CODEX_HOME` than the service's are not listed. Only tmux sessions named `wod-…` on the service's socket
  are its sessions. (`apps/server/src/sessions/sessionName.ts`, `apps/web/src/components/NewSessionSheet.tsx`)
