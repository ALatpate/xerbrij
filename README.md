<p align="center"><img src="docs/banner.svg" alt="Xerbrij. Read any schedule. Trust every date." width="100%"></p>

<p align="center"><a href="https://xerbrij.netlify.app"><img alt="Try the live demo" src="https://img.shields.io/badge/try_the_live_demo-xerbrij.netlify.app-22e6d0?style=for-the-badge&labelColor=6c3ff0"></a></p>

<p align="center">
<a href="LICENSE"><img alt="Licence: MIT" src="https://img.shields.io/badge/licence-MIT-22e6d0?style=for-the-badge&labelColor=110826"></a>
<img alt="Runs in the browser" src="https://img.shields.io/badge/runs_in-your_browser-8b5cff?style=for-the-badge&labelColor=110826">
<img alt="Uploads: none" src="https://img.shields.io/badge/uploads-none-ff4fa3?style=for-the-badge&labelColor=110826">
</p>

Xerbrij converts schedules between Primavera P6 and Microsoft Project, checks their logic, and shows what could delay the finish. It is one web page. Your file never leaves your computer.

<p align="center"><img src="docs/3d.gif" alt="A programme drawn as 3D blocks, turned with the mouse" width="100%"></p>
<p align="center"><a href="docs/tour.mp4"><b>Watch the one-minute tour</b></a></p>

## What it does

| | |
|---|---|
| **Convert** | Reads MPP, XER, P6 XML, Project XML, MPX, GanttProject, JSON and CSV. Writes all of these except MPP. Every output is read back and compared before you download it. |
| **Check** | The DCMA 14-point check, dates in the past, broken logic, and names left in the notes. |
| **Compare** | What changed between two revisions, and which change moved the finish. |
| **Follow progress** | Up to 12 updates side by side, with the milestones that keep slipping. |
| **Decide** | The activities that could move the finish, and what a delay would really do. |
| **Measure risk** | Monte Carlo simulation with a risk register, confidence dates and sensitivity. |
| **See** | A Gantt viewer, a logic graph, and the 3D programme above. |

## Your name on the reports

Add a company name, a logo and a colour on the start page. They appear on every PDF, Excel and HTML report. All of it is optional and stays in your browser.

<p align="center"><img src="docs/start.gif" alt="Adding a company name, logo and colour on the start page" width="100%"></p>
<p align="center"><img src="docs/reports.webp" alt="Three PDF reports with the company's logo and colour" width="100%"></p>

## Test the finish date

The simulation recalculates the whole programme thousands of times, using its own logic, calendars and progress.

<p align="center"><img src="docs/risk.gif" alt="Running a risk simulation and reading the results" width="100%"></p>

That heavy part is written in [Blood](https://github.com/anomalyco/blood), a new open-source language that compiles to WebAssembly. A JavaScript version of the same calculation checks its first results in every simulation, and takes over if they differ.

<p align="center"><img src="docs/speed.svg" alt="5,000 full date calculations: JavaScript 374 ms, Blood 99 ms" width="88%"></p>

## See which dates keep slipping

<p align="center"><img src="docs/progress.gif" alt="Four updates of a programme and the milestones that moved" width="100%"></p>

## Try it

**In your browser:** open [xerbrij.netlify.app](https://xerbrij.netlify.app) and pick one of the sample questions on the home page.

**On your own computer:** you need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/ALatpate/xerbrij.git
cd xerbrij
npm install
npm start
```

The home page has a sample building project, the Aurora Research Centre, with four revisions and one draft that has mistakes planted in it. The building, the people and the dates are invented.

## Put it on your own site

`npm run build` writes a plain folder, `dist/`. Any web host can serve it, and it needs no server code.

| Host | How |
|---|---|
| **Netlify** | [![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/ALatpate/xerbrij) or drop the `dist` folder on the Deploys page |
| **Vercel** | Import the repository. `vercel.json` has the settings. |
| **Cloudflare Pages** | Build command `npm run build`, output folder `dist` |
| **GitHub Pages** | Run the *Publish to GitHub Pages* workflow in your fork |
| **Your own server** | Copy `dist/` to any folder that is served over HTTPS |

## How it works

```mermaid
flowchart LR
  A["P6, Project and other files"] --> B["Readers"]
  B --> C(("One schedule model"))
  C --> D["Writers"] --> E["Converted file"]
  E -. "read back and compared" .-> C
  C --> F["Critical path engine"]
  F --> G["Checks and comparisons"]
  F --> H["Risk simulation in Blood"]
  G --> I["PDF, Excel and HTML reports"]
  H --> I
  classDef n fill:#1d1140,stroke:#8b5cff,color:#fff
  classDef m fill:#6c3ff0,stroke:#22e6d0,color:#fff
  class A,B,D,E,F,G,H,I n
  class C m
```

| Folder | What is in it |
|---|---|
| `src/readers`, `src/writers`, `src/xer` | One file for each format |
| `src/engine` | Critical path calculation |
| `src/quality`, `src/decide`, `src/risk` | Checks, delay tests and simulation |
| `src/reports` | PDF, Excel and HTML output |
| `src/views`, `src/ui`, `src/app` | Screens |
| `engine` | The Blood source and its compiled WebAssembly |

`npm test` opens the app in Chrome. It checks recalculated dates, round trips through each main format, both engines against each other, and that nothing is sent to another site.

## Limits

- It cannot write `.mpp`. Microsoft Project opens the Project XML it writes instead.
- P6 may schedule some settings differently. Press F9 in P6 and compare the dates before you rely on a converted file.
- Risk results depend on the ranges you choose.

## Licence

[MIT](LICENSE), free for any use. One file, `src/readers/mpp.js`, is under [LGPL-2.1-or-later](LICENSE-LGPL-2.1.txt) because it follows the file layout worked out by [MPXJ](https://github.com/joniles/mpxj). Other credits are in [THIRD-PARTY-NOTICES](public/THIRD-PARTY-NOTICES.txt).

Primavera P6 is a trademark of Oracle. Microsoft Project is a trademark of Microsoft. Xerbrij is not connected to either company.

Created by [Aniket Latpate](https://github.com/ALatpate).
