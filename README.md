# Complira

Local privacy review workbench for fictional-data evaluation. Start with [the Windows founder guide](docs/FOUNDER_GUIDE.md). Check [implementation status](docs/BUILD_STATUS.md) and [release controls](docs/RELEASE_CHECKLIST.md) before any client use. Requirements are preserved in [the specification](docs/SPEC.md).

Node 24, npm 11, TypeScript, Express server-rendered HTML, Passport Local and embedded PostgreSQL. Run npm ci, npm run setup and npm run dev. Tests use npm run verify with Chromium. On Windows double-click Start-Complira.cmd after installing Node 24. Single-user embedded storage opens Today directly, including for existing owner-only databases. Anyone using the PC has full access while running. Never forward the port. Set COMPLIRA_ACCOUNTS=1 in .env for account mode. Shared databases still require sign-in. No outbound email, analytics, legal retrieval or hosted AI.

## Assessment workflow

From an engagement, use Overview to plan the work, Controls to include optional sector and system tests, Questions to settle missing facts, and Results to rate findings and sign the gap register. Reports produces the downloadable workbook. See the founder guide for the optional COMPLIRA_KEY setting, migration and backup procedure. The default remains password-free local evaluation.

On the first Today screen, choose **Explore sample workspace** to try the fictional clients. [Desktop preview](docs/examples/Welcome-1280.png) · [Mobile preview](docs/examples/Welcome-390.png)
