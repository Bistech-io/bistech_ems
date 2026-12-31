<p align="center"><a href="https://bistech-ems.vercel.app"><picture>
  <source media="(max-width: 700px)" srcset=".github/readme/hero-tall.webp">
  <img src=".github/readme/hero.webp" width="100%" alt="BisTech EMS on a laptop, a tablet and a phone. One platform to run your entire workforce: attendance, projects, people and communication, on every device.">
</picture></a></p>

<p align="center"><b>The employee management system of BisTech.</b><br>
Attendance, project delivery, company notices and employee records in one application.</p>

<p align="center"><a href="https://bistech-ems.vercel.app"><b>Open the app</b></a> &nbsp;·&nbsp; <a href="#getting-started">Getting started</a> &nbsp;·&nbsp; <a href="https://github.com/Bistech-io/bistech_ems_server">Server repository</a></p>

## Overview

Daily operations are often spread across spreadsheets, chat groups and separate tools. BisTech EMS brings them into one place: who is working today, how each project is progressing, what has been announced, and who is responsible for what. Access follows the role and department of each employee.

## Features

<p align="center">
<picture>
  <source media="(max-width: 700px)" srcset=".github/readme/tiles-1-tall.webp">
  <img src=".github/readme/tiles-1.webp" width="100%" alt="Clear dependencies: every ticket shows what it waits for, and what waits for it. Department Kanban: your whole department's tickets, not only your own.">
</picture>
<picture>
  <source media="(max-width: 700px)" srcset=".github/readme/tiles-2-tall.webp">
  <img src=".github/readme/tiles-2.webp" width="100%" alt="Daily food menu: today's and tomorrow's lunch on the company board. Remote workspace: see who is available, in a meeting or away, wherever they work.">
</picture>
<picture>
  <source media="(max-width: 700px)" srcset=".github/readme/tiles-3-tall.webp">
  <img src=".github/readme/tiles-3.webp" width="100%" alt="Attendance: check in and out in the app, and the monthly record is calculated for you. Light and dark, on your phone and on your computer.">
</picture>
</p>

<details>
<summary><b>Full feature list</b></summary>
<br>

| Module | Description |
|---|---|
| **Task board** | Projects, phases and tickets on one visual board, with dependencies and progress |
| **Kanban** | The same tickets grouped by status, with a filter for your own work |
| **Project import** | Create or update a project from a JSON plan, with a preview of every change before it is saved |
| **Project history** | Completed projects are handed over and kept as a read-only record |
| **Attendance** | Check-in and check-out, late calculation, weekends and a monthly calendar |
| **Public board** | Official notices, employee opinions and the daily food menu |
| **Remote workspace** | Live availability of employees who work remotely |
| **Notifications** | In-app notifications, full history and personal preferences |
| **Administration** | Employees, departments, teams, designations, roles and guest accounts |

</details>

## Access control

| Role | Tickets they can read | Tickets they can change |
|---|---|---|
| **Super Admin** | All tickets | All tickets |
| **Department Head** | All tickets of the department | All tickets of the department |
| **Employee** | All tickets of the department, and any assigned to them | Tickets assigned to or created by them, and all tickets of projects they created |
| **Guest** | View only | None |

Tickets of other departments appear on the board with their title, status, assignees and dates. Descriptions, checklists and comments remain private. Every rule is enforced by the server.

## New in 2.0

- **New task board** with dependencies, Kanban and project history. It replaces the previous task page.
- **Daily food menu** on the public board.
- **Remote workspace**, notifications and guest accounts.
- **Faster navigation** on mobile devices.

## Getting started

**Requirements:** Node.js 22 and a running instance of the [BisTech EMS server](https://github.com/Bistech-io/bistech_ems_server).

```bash
git clone https://github.com/Bistech-io/bistech_ems.git
cd bistech_ems
npm install
cp .env.example .env.local
```

Set the server address in `.env.local`:

```env
API_INTERNAL_URL="http://localhost:4000"
NEXT_PUBLIC_SERVER_ORIGIN="http://localhost:4000"
```

Then start the application:

```bash
npm run dev
```

It runs at [localhost:3000](http://localhost:3000).

<details>
<summary><b>Commands</b></summary>
<br>

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run the TypeScript compiler without output |
| `npm test` | Run unit and component tests |
| `npm run test:e2e` | Run browser tests |

</details>

<details>
<summary><b>Technology</b></summary>
<br>

Next.js 16, React 19, TypeScript, Tailwind CSS 4, TanStack Query 5, Zod 4 and Framer Motion. Tested with Vitest and Playwright.

The browser communicates only with this application, which forwards `/api/*` requests to the server. Session cookies therefore stay on one origin.

</details>

<details>
<summary><b>Project structure</b></summary>
<br>

```text
src/app/          pages and layouts
src/features/     feature modules: task-board, attendance, food-menu, remote-workspace…
src/components/   shared interface components
src/lib/          API client, permissions, helpers
packages/         request and response shapes shared across the application
tests/            unit and component tests
e2e/              browser tests
docs/             product and technical documents
```

</details>

## Contributing

Create a branch from `dev` named `<owner>/<type>/<description>`, for example `saadferozee/feat/leave-requests`, and open a pull request to `dev`. Releases are merged from `dev` to `main`. See [AGENTS.md](AGENTS.md) for the full guidelines.

<sub>Screenshots show demonstration data.</sub>

<p align="center">Maintained by the <b>BisTech</b> engineering team</p>
