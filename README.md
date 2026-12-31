<p align="center"><a href="https://bistech-ems.vercel.app"><picture>
  <source media="(max-width: 700px)" srcset=".github/readme/hero-tall.webp">
  <img src=".github/readme/hero.webp" width="100%" alt="BisTech EMS. Kaj koto dur? The work, the people and the lunch menu. One place to look.">
</picture></a></p>

<p align="center"><b>Attendance, tickets, notices, desks and lunch. One login.</b><br>
Works on your phone and your computer, in light and dark.</p>

<p align="center"><a href="https://bistech-ems.vercel.app"><b>Open the app</b></a> &nbsp;·&nbsp; <a href="#run-it-yourself">Run it yourself</a> &nbsp;·&nbsp; <a href="https://github.com/Bistech-io/bistech_ems_server">The server</a></p>

## You know this office

**10:00:** who's in today?<br>
**12:30:** *aj ki ranna?*<br>
**5:55:** *bhai, kaj koto dur?*

The answers are in a sheet, three chats and somebody's head. That somebody is on leave.

BisTech EMS keeps all of it in one place, so you can look instead of ask.

## What you get

<p align="center">
<picture>
  <source media="(max-width: 700px)" srcset=".github/readme/tiles-1-tall.webp">
  <img src=".github/readme/tiles-1.webp" width="100%" alt="Follow the line: every ticket shows what it waits for, and what waits for it. One Kanban: your whole department's tickets, not only your own.">
</picture>
<picture>
  <source media="(max-width: 700px)" srcset=".github/readme/tiles-2-tall.webp">
  <img src=".github/readme/tiles-2.webp" width="100%" alt="Aj ki ranna? Today's lunch, drawn, and tomorrow's too. Everybody's in, even the ones at home: grab a desk, pin a note, call for cha.">
</picture>
<picture>
  <source media="(max-width: 700px)" srcset=".github/readme/tiles-3-tall.webp">
  <img src=".github/readme/tiles-3.webp" width="100%" alt="In by ten: hold to check in, hold to check out, and your month fills itself in. Day desk, night desk: light and dark, on your phone and on your computer.">
</picture>
</p>

<details>
<summary><b>All of it, in words</b></summary>
<br>

- **Task board.** Projects, phases and tickets on one big canvas. Lines show which ticket waits for which, and fill up as the work gets done.
- **Kanban.** The same tickets in five columns. Tick **Only mine** when you just want your own list.
- **Project JSON.** Copy the format, let your AI agent write the plan, paste it back. You see every change before it's saved.
- **History.** A finished project can be handed over, then moved off the board into a read-only record.
- **Attendance.** Hold to check in, hold to check out. Late minutes, weekends and your month are worked out for you.
- **Public board.** Pinned notices, and sticky notes for opinions.
- **Food menu.** The Food Announcer picks the dishes, and the board draws the plate, in Bangla.
- **Remote Workspace.** A desk with your name on it. Pick a look, set a status like *Lunch*, *Prayer break* or *DND*, and leave a note.
- **Notifications.** A bell, a full history, and your own choice of what reaches you.
- **People.** Directory, departments, teams, roles and profiles.
- **Guest accounts.** For someone who should look but not touch.

</details>

## Who sees what

| You are | Tickets you can read | Tickets you can change |
|---|---|---|
| **Employee** | Every ticket of your department, and any you're on | Yours, the ones you created, and every ticket in a project you created |
| **Department head** | Every ticket of your department | All of them |
| **Super Admin** | Everything | Everything |
| **Guest** | The board, view only | None |

Tickets of other departments still show on the board with their title, status, people and dates. Their description, checklist and comments stay private. The server decides all of this, not the page.

## New in 2.0

- **A new task board.** It replaces the old task page.
- **The food menu**, drawn on the public board.
- **Remote Workspace**, notifications and guest accounts.
- **Quicker on phones.** The bottom bar and the side menu open without the wait.

## Run it yourself

You need **Node.js 22** and a running [BisTech EMS server](https://github.com/Bistech-io/bistech_ems_server).

```bash
git clone https://github.com/Bistech-io/bistech_ems.git
cd bistech_ems
npm install
cp .env.example .env.local
npm run dev
```

In `.env.local`, point the app at your server before you start:

```env
API_INTERNAL_URL="http://localhost:4000"
NEXT_PUBLIC_SERVER_ORIGIN="http://localhost:4000"
```

Then open [localhost:3000](http://localhost:3000).

<details>
<summary><b>Commands</b></summary>
<br>

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build` | Builds it for production |
| `npm start` | Runs the production build |
| `npm run lint` | Checks the code style |
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the unit and component tests |
| `npm run test:e2e` | Runs the browser tests |

</details>

<details>
<summary><b>What it's made of</b></summary>
<br>

Next.js 16, React 19, TypeScript, Tailwind CSS 4, TanStack Query 5, Zod 4 and Framer Motion. Tested with Vitest and Playwright.

The browser only ever talks to this app. It passes `/api/*` on to the server, so the login cookies stay on one site.

</details>

<details>
<summary><b>Where things are</b></summary>
<br>

```text
src/app/          pages and layouts
src/features/     one folder per part: task-board, attendance, food-menu, remote-workspace…
src/components/   shared interface pieces
src/lib/          API client, permissions, helpers
packages/         request and response shapes shared across the app
tests/            unit and component tests
e2e/              browser tests
docs/             product and technical documents
```

</details>

## Working on it

Branch from `dev`, and start the name with your own: `saadferozee/feat/…`, `ashik/fix/…`. Open the pull request to `dev`. `main` is what everyone is using. The full rules are in [AGENTS.md](AGENTS.md).

<sub>The screens are real. The people and tickets in them are made up.</sub>

<p align="center">Built by the <b>BisTech</b> engineering team</p>
