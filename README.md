<p align="center">
  <img src="docs/media/hero.webp" alt="Tavla, 3D backgammon for two phones, developed by Göktürk Doğan. The same board turns from walnut to neon, dragon fire and deep space while dice and checkers move" width="100%">
</p>

<p align="center">
  <a href="https://github.com/gokturkdogan"><img alt="Developed by Göktürk Doğan" src="https://img.shields.io/badge/developed%20by-G%C3%B6kt%C3%BCrk%20Do%C4%9Fan-CAA76A?style=for-the-badge&labelColor=102E30"></a>
  <img alt="Languages: Turkish and Russian" src="https://img.shields.io/badge/T%C3%BCrk%C3%A7e-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-A65038?style=for-the-badge&labelColor=A65038">
  <img alt="Installable PWA" src="https://img.shields.io/badge/PWA-no%20app%20store-CAA76A?style=for-the-badge&labelColor=102E30">
</p>

<h3 align="center">Send a link. Roll the dice. Treat your rival to a tea.</h3>

<br>

## 📱 One match, two worlds

<p align="center">
  <img src="docs/media/two-phones.webp" alt="One live match on two phones. Ali plays in Turkish on a neon board, Vera answers in Russian on a rose board" width="760">
</p>

<p align="center">The same live match. Everyone sees their <b>own board</b>, in their <b>own language</b>.</p>

<br>

## 🎨 Dress your table

<p align="center">
  <img src="docs/media/boards.webp" alt="Eight boards turning: rose, night, İznik tile, mother-of-pearl, marble, neon, dragon and space" width="100%">
</p>
<p align="center">
  <img src="docs/media/checkers.webp" alt="Eight engraved checker sets, each leaving its own trail of light as it moves" width="49%">
  <img src="docs/media/dice.webp" alt="Eight dice sets landing with petals, stars, ice, neon, fire, lightning and galaxies" width="49%">
</p>

<p align="center"><b>8 boards · 8 checker sets · 8 dice sets</b>, all modelled in code.</p>

<br>

## ☕ Treat your rival

<p align="center">
  <img src="docs/media/treats.webp" alt="Coffee, baklava, watermelon, simit, ice cream and hookahs land next to the board one after another" width="100%">
</p>

<p align="center"><b>25 treats, 7 of them hookahs.</b> Order one and it lands on both screens.</p>

<br>

## 👑 Win gold, wear it

<table>
<tr>
<td width="42%" align="center">
  <img src="docs/media/shop.webp" alt="The shop on a phone. An İznik tile board turns, is bought with gold and put on, then the lightning dice are thrown" width="100%">
</td>
<td width="58%" align="center">

  <img src="public/avatars/ejder.svg" alt="Dragon" width="30%">
  <img src="public/avatars/anka.svg" alt="Phoenix" width="30%">
  <img src="public/avatars/aslan.svg" alt="Lion" width="30%">
  <br>
  <img src="public/avatars/robot.svg" alt="Robot" width="30%">
  <img src="public/avatars/astronot.svg" alt="Astronaut" width="30%">
  <img src="public/avatars/ahtapot.svg" alt="Octopus" width="30%">
  <br>
  <img src="public/avatars/buyucu.svg" alt="Wizard" width="30%">
  <img src="public/avatars/korsan.svg" alt="Pirate" width="30%">
  <img src="public/avatars/panda.svg" alt="Panda" width="30%">
  <br>
  <img src="public/avatars/hayalet.svg" alt="Ghost" width="30%">
  <img src="public/avatars/nazar.svg" alt="Evil eye charm" width="30%">
  <img src="public/avatars/sanskedisi.svg" alt="Lucky cat" width="30%">

<br>

<b>28 avatars · 14 frames · 13 name effects</b>

</td>
</tr>
</table>

<br>

## 🎬 At the table

<p align="center">
  <img src="docs/media/opening.webp" alt="The rival appears, the neon board opens and one die each decides who starts" width="49%">
  <img src="docs/media/hit.webp" alt="On the space board a checker is hit and flies to the bar, plus eight points" width="49%">
</p>
<p align="center">
  <img src="docs/media/gammon.webp" alt="On the dragon board the last checkers are borne off. A gammon brings a trophy and one hundred gold" width="100%">
</p>

<br>

## 🧰 Built with

<p align="center">
  <img src="docs/media/tech.svg" alt="Next.js, React, TypeScript, Three.js, WebGL, PWA, Node.js, PostgreSQL, Neon, Drizzle, Better Auth, Ably, Vercel, Docker, Vitest, Playwright, pnpm and GitHub Actions" width="100%">
</p>

<br>

## ⚡ How a move travels

<p align="center">
  <img src="docs/media/flow.svg" alt="Ali asks for a roll. The server rolls the dice and saves them in Postgres. Ali confirms the move, Ably nudges Vera's phone, and her phone reads the move from the server" width="100%">
</p>

<p align="center">The server rolls, referees and keeps the clock. <b>Phones only ask and draw.</b></p>

<br>

## 🚀 Play it locally

```bash
pnpm install
pnpm dev:yerel     # http://localhost:3000
```

Needs Node.js 26, pnpm 10 and Docker. No keys, no accounts. Sign-up codes land on `/onizleme/posta`. Open a second browser profile and play yourself.

<br>

## 🔍 Under the hood

<details>
<summary><b>Everything the pictures do not say</b></summary>

<br>

<table>
<tr>
<td width="34%" align="center">
  <img src="docs/media/languages.webp" alt="The lobby switches from Turkish to Russian and back without reloading" width="100%">
</td>
<td width="66%">

- 🪵 **No model or texture files.** Boards, checkers, dice, treats and even the sounds are generated in code.
- ⚖️ **One referee.** Dice, clock, moves, gold and results are decided on the server in one locked transaction. A repeated request never plays twice.
- 🔁 **Nothing gets lost.** Reload, lose signal or switch tabs and the match picks up where it was.
- ♿ **Playable without 3D or a pointer.** Keyboard and screen reader controls, reduced motion, and a flat board when WebGL is missing.
- 🔋 **Quiet when idle.** Nothing is drawn while nothing moves.
- 🔐 **E-mail and password sign-in.** A six-digit code confirms the address and resets a forgotten password.

</td>
</tr>
</table>

</details>

<details>
<summary><b>Stack and versions</b></summary>

<br>

| Layer | Technology |
| --- | --- |
| **App** | Next.js 16.5 App Router, React 19.3, TypeScript 6.0 in strict mode, CSS Modules |
| **3D** | Three.js 0.188 without a wrapper: procedural geometry, textures and lighting, one canvas |
| **Sound** | Web Audio, every effect synthesized on the device |
| **Data** | Neon PostgreSQL 18, Drizzle ORM 0.45, `pg` pool, versioned SQL migrations |
| **Identity** | Better Auth 1.7, password sign-in, e-mail codes with Nodemailer 10.6 over Gmail |
| **Live updates** | Adaptive polling by default, Ably 2.30 when a key is present |
| **Hosting** | Vercel functions in Frankfurt, next to the database |
| **Security** | Nonce-based Content Security Policy, limited database role, request limits |
| **Testing** | Vitest 5.1, Playwright 1.66 on Chromium and WebKit, axe 4.14, disposable PostgreSQL in Docker |
| **Tooling** | Node.js 26, pnpm 10, ESLint 9, Sharp and Fontkit for the brand assets, GitHub Actions |

</details>

<details>
<summary><b>Architecture</b></summary>

<br>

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
        API["⚖️ Match · lobby · shop<br/>account routes"]
        ENG["♟️ Rules engine<br/>pure TypeScript"]
    end
    DB[("🐘 Neon<br/>Postgres")]
    AB["📡 Ably<br/>optional"]
    GM["✉️ Gmail SMTP<br/>confirmation codes"]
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

The notification carries no board, only the hint that something changed. A lost, late or repeated one can never show a wrong position.

</details>

<details>
<summary><b>Measured, not promised</b></summary>

<br>

| | Production build, Apple M4 Pro |
| --- | --- |
| Sign-in page, cold load | 381 KB compressed, no Three.js |
| Table, cold load | 478 KB compressed, every board, set and treat included |
| Frames drawn while idle | 0 |
| Frame time on the desktop GPU | p50 16.7 ms, p95 16.8 ms |
| Ten visits to the table | No growth in canvases, textures, audio nodes or listeners |
| WCAG 2.2 AA scan with axe | 0 violations in both languages |

Reproduce with `pnpm olcum`. Not measured yet: physical phones, and update delay between the live server and database. The full record is in [docs/QA.md](docs/QA.md) (Turkish).

</details>

<details>
<summary><b>Repository map</b></summary>

<br>

```text
src/game/     Rules engine: board, moves, results
src/play/     Draft turns, playback, rewards, match history
src/scene/    The 3D table: boards, checkers, dice, treats, trails, camera
src/audio/    Synthesized sound
src/server/   Referee, lobby, shop, accounts, mail, database
src/live/     Polling and notifications
src/i18n/     Turkish and Russian catalogs
src/ui/       Screens, shop, profile, dialogs, the flat board
scripts/marka Logo, avatars and every picture on this page
tests/        Unit, database, browser, measurement and recording suites
docs/         Decisions, quality record, operations and the phase plan (Turkish)
```

Setup, commands and the phase workflow: [docs/GELISTIRICI.md](docs/GELISTIRICI.md) (Turkish)

</details>

<details>
<summary><b>Credits</b></summary>

<br>

- Built phase by phase with [Claude Code](https://claude.com/claude-code) under the developer's direction. Each phase has its brief in [docs/phases](docs/phases).
- The logo, avatars, boards, treats, textures and sounds were made for this project. Sources are listed in [docs/VARLIKLAR.md](docs/VARLIKLAR.md).
- Fonts: Cormorant and Onest, both under the SIL Open Font License 1.1.
- Technology logos: Simple Icons (CC0) and Ably UI (Apache-2.0). They remain trademarks of their owners.
- Every clip comes from the game's own 3D scene and screens, played by sample accounts.

</details>

<br>

<p align="center">
  <a href="https://github.com/gokturkdogan"><img src="docs/media/developer.svg" alt="Developed by Göktürk Doğan" width="100%"></a>
</p>

<p align="center">
  <a href="https://github.com/gokturkdogan"><img alt="GitHub: gokturkdogan" src="https://img.shields.io/badge/github-gokturkdogan-CAA76A?style=for-the-badge&logo=github&logoColor=F4E9D1&labelColor=102E30"></a>
  <a href="https://claude.com/claude-code"><img alt="Built with Claude Code" src="https://img.shields.io/badge/built%20with-Claude%20Code-D97757?style=for-the-badge&logo=claude&logoColor=F4E9D1&labelColor=102E30"></a>
</p>
