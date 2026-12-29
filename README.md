<p align="center">
  <img src="docs/media/banner.svg" alt="Tavla: 3D backgammon for two phones, in Turkish and Russian. Two dice roll in, a checker moves and hits a blot" width="100%">
</p>

<p align="center">
  <img alt="Next.js 16.5" src="https://img.shields.io/badge/Next.js-16.5-000000?style=for-the-badge&logo=nextdotjs&logoColor=white">
  <img alt="React 19.3" src="https://img.shields.io/badge/React-19.3-149ECA?style=for-the-badge&logo=react&logoColor=white">
  <img alt="Three.js r188" src="https://img.shields.io/badge/Three.js-r188-000000?style=for-the-badge&logo=threedotjs&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
  <img alt="Neon Postgres" src="https://img.shields.io/badge/Neon-Postgres%2018-00E599?style=for-the-badge&logo=postgresql&logoColor=white">
  <img alt="Vercel" src="https://img.shields.io/badge/Vercel-fra1-000000?style=for-the-badge&logo=vercel&logoColor=white">
  <br>
  <img alt="Installable PWA" src="https://img.shields.io/badge/PWA-installable-CAA76A?style=for-the-badge">
  <img alt="Languages: Turkish and Russian" src="https://img.shields.io/badge/languages-TR%20%C2%B7%20RU-A65038?style=for-the-badge">
  <a href="#-built-with-claude"><img alt="Built with Claude Code" src="https://img.shields.io/badge/built%20with-Claude%20Code-D97757?style=for-the-badge&logo=claude&logoColor=white"></a>
</p>

<p align="center">
  <b>One walnut board. Two phones. No app store.</b><br>
  Tavla is the backgammon played in Turkish coffee houses, rebuilt as a real 3D table in the browser.<br>
  Sign in with an e-mail code, send a friend a link, roll.
</p>

---

## 🎲 One match, two phones

<table>
<tr>
<td width="480" valign="top" align="center">
  <img src="docs/media/two-phones.webp" alt="The same match on two phones. Ali plays in Turkish, Vera sees the move arrive on her Russian screen, rolls and answers" width="460">
  <br><sub>Two separate sessions on the production build, in real time</sub>
</td>
<td valign="top">

**What you are looking at**

1. 🇹🇷 The left phone plays in Turkish, the right one in Russian.
2. 🤝 Each player sees the board from their own side. Home is always near your right hand.
3. ✋ A move is a private draft until you confirm it. Your opponent never sees you hesitate.
4. 🎲 The server rolls the dice, checks the move and keeps the clock: 90 seconds per turn.
5. 🔁 Reload, lose signal or switch tabs. The match picks up where it was.

</td>
</tr>
</table>

## 🎬 In motion

| The opening roll | A hit |
| :---: | :---: |
| <img src="docs/media/opening.webp" alt="The opponent card appears, the board opens and one die per player decides who starts" width="430"> | <img src="docs/media/hit.webp" alt="A dark checker lands on a single light checker and sends it to the bar" width="430"> |
| One die each. The higher one starts. | A lone checker is sent to the bar, on the Russian screen. |

| Bearing off a gammon | Turkish ⇄ Russian |
| :---: | :---: |
| <img src="docs/media/gammon.webp" alt="The last two light checkers are borne off and the screen announces a gammon worth two points" width="430"> | <img src="docs/media/languages.webp" alt="The lobby switches from Turkish to Russian and back without reloading" width="140"> |
| The last two checkers leave. *Mars*, two points. | Switches in place, without a reload. |

<sub>Recorded with `pnpm tanitim` from the production build. The recorder sets up each starting position, the game does the rest. The players are sample accounts.</sub>

## ✨ Highlights

- 🪵 **A real 3D table.** Walnut, felt, brass and mother-of-pearl, generated in code. No model or texture files to download.
- 🔊 **Sounds without files.** Wood and dice are synthesized with Web Audio, triggered by contact in the scene.
- ⚖️ **The server is the referee.** Dice, clock, moves and results are decided in one locked transaction. A repeated request never plays twice.
- 📱 **Built for thumbs.** From 320 px wide, portrait and landscape, with targets of at least 44 px.
- ♿ **Playable without 3D or a pointer.** Keyboard and screen reader controls, reduced motion, and a flat board when WebGL is missing.
- 🔋 **Quiet when idle.** Nothing is drawn while nothing moves. On slow devices, resolution and shadows step down by measured frame time.
- 📴 **Installable.** Works as a PWA. Match data and private responses are never cached.

---

## 🧭 How a turn travels

```mermaid
sequenceDiagram
    autonumber
    participant A as 📱 Ali
    participant S as ⚖️ Server
    participant D as 🐘 Postgres
    participant V as 📱 Vera
    A->>S: roll (command id, revision)
    S->>D: lock match, roll dice, append event
    D-->>S: committed
    S-->>A: dice
    Note over A: moves stay a local draft
    A->>S: confirm turn
    S->>D: replay rules, append event, start Vera's clock
    S-->>V: "there is something new"
    V->>S: read the match with her own session
    S-->>V: events since her revision
    Note over V: the same dice and checkers move
```

The notification carries no board, only the hint that something changed. A lost, late or repeated one can never show a wrong position. Without a notification provider the screens simply ask the server.

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph PH["📱 Phone"]
        direction TB
        UI["🖥️ Next.js · React<br/>TR · RU"]
        GL["🎲 Three.js table<br/>loaded only for a match"]
        SW["📴 Service worker<br/>public files only"]
    end
    subgraph VC["▲ Vercel · fra1"]
        direction TB
        API["⚖️ Match · lobby · account<br/>routes"]
        ENG["♟️ Rules engine<br/>pure TypeScript"]
    end
    DB[("🐘 Neon<br/>Postgres")]
    AB["📡 Ably<br/>optional"]
    GM["✉️ Gmail SMTP<br/>sign-in codes"]
    UI ==>|"HTTPS · session cookie"| API
    UI --- GL
    UI -.- SW
    API --> ENG
    API ==>|"transactions"| DB
    API -.->|"after commit"| AB
    AB -.->|"something new"| UI
    API --> GM
    classDef node fill:#F4E9D1,stroke:#45291F,stroke-width:2px,color:#102E30;
    classDef data fill:#CAA76A,stroke:#45291F,stroke-width:2px,color:#24140E;
    class UI,GL,SW,API,ENG node; class DB,AB,GM data;
    linkStyle default stroke:#CAA76A,stroke-width:2px
    style PH fill:#102E30,stroke:#CAA76A,color:#F4E9D1
    style VC fill:#45291F,stroke:#CAA76A,color:#F4E9D1
```

The same rules engine runs in the browser for the draft and on the server for the verdict. It has no clock, no randomness and no I/O, so every match can be replayed from its events.

## 🧰 Tech stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,ts,threejs,nodejs,pnpm,postgres,vercel,docker,githubactions&perline=10" alt="Next.js, React, TypeScript, Three.js, Node.js, pnpm, PostgreSQL, Vercel, Docker, GitHub Actions">
</p>

| Layer | Technology |
| --- | --- |
| **App** | Next.js 16.5 App Router, React 19.3, TypeScript 6.0 in strict mode, CSS Modules |
| **3D** | Three.js 0.188 without a wrapper: procedural geometry, textures and lighting, one canvas |
| **Sound** | Web Audio, every effect synthesized on the device |
| **Data** | Neon PostgreSQL 18, Drizzle ORM 0.45, `pg` pool, versioned SQL migrations |
| **Identity** | Better Auth 1.7, six-digit e-mail codes with Nodemailer 10.6, no passwords |
| **Live updates** | Adaptive polling by default, Ably 2.30 when a key is present |
| **Hosting** | Vercel functions in Frankfurt, next to the database |
| **Security** | Nonce-based Content Security Policy, limited database role, request limits |
| **Testing** | Vitest 5.1, Playwright 1.66 on Chromium and WebKit, axe 4.14, disposable PostgreSQL in Docker |
| **Tooling** | Node.js 26, pnpm 10, ESLint 9, Sharp and Fontkit for the brand assets, GitHub Actions |

## 📏 Measured, not promised

Production build on an Apple M4 Pro with a local database. Reproduce with `pnpm olcum`.

| | Result |
| --- | --- |
| Sign-in page, cold load | 361 KB compressed, no Three.js |
| Table, cold load | 411 KB compressed |
| Frames drawn while idle | 0 |
| Frame time on the desktop GPU | p50 16.7 ms, p95 16.8 ms |
| Ten visits to the table | No growth in canvases, textures, audio nodes or listeners |
| WCAG 2.2 AA scan with axe | 0 violations in both languages |

Not measured yet: frame rate on physical phones and update delay between the live server and database. The full record, including what has not been tried, is in [docs/QA.md](docs/QA.md) (Turkish).

## 🚀 Run it locally

You need pnpm 10 and Docker. No account or secret is required.

```bash
pnpm install
pnpm dev:yerel     # http://localhost:3000 with a disposable database
```

Sign-in codes appear at `/onizleme/posta`. Open a second browser profile to play against yourself.

## 🗂️ Repository map

```text
src/game/     Rules engine: board, moves, results
src/play/     Draft turns, playback, match history
src/scene/    The 3D table: camera, checkers, dice, materials, quality
src/audio/    Synthesized sound
src/server/   Referee, lobby, accounts, mail, database
src/live/     Polling and notifications
src/i18n/     Turkish and Russian catalogs
src/ui/       Screens, dialogs, the flat board
tests/        Unit, database, browser, measurement and recording suites
docs/         Decisions, quality record, operations and the phase plan (Turkish)
```

📘 Setup, commands and the phase workflow: [docs/GELISTIRICI.md](docs/GELISTIRICI.md) (Turkish)

## 👤 Developer

**Göktürk Doğan** · product idea, direction and every release decision · [github.com/gokturkdogan](https://github.com/gokturkdogan)

## 🤖 Built with Claude

Tavla was built in 16 phases together with [Claude Code](https://claude.com/claude-code), under the developer's direction.

- 🧭 **One phase at a time.** Each has its own brief in [docs/phases](docs/phases) and a written acceptance test.
- 🧾 **Evidence over claims.** A check that was not run is recorded as not run.
- 🛡️ **Guard rails.** [CLAUDE.md](CLAUDE.md) rules out commits, deployments and live schema changes without permission.

## 📜 Credits

- The logo, avatars, table, textures and sounds were made for this project. Sources are listed in [docs/VARLIKLAR.md](docs/VARLIKLAR.md).
- Fonts: Cormorant and Onest, both under the SIL Open Font License 1.1.
