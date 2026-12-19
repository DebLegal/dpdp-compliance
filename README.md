# Complira

Local privacy review workbench for fictional-data evaluation. Start with [the Windows founder guide](docs/FOUNDER_GUIDE.md). Check [implementation status](docs/BUILD_STATUS.md) and [release controls](docs/RELEASE_CHECKLIST.md) before any client use. Requirements are preserved in [the specification](docs/SPEC.md).

Node 24, npm 11, TypeScript, Express server-rendered HTML, Passport Local and embedded PostgreSQL. Run npm ci, npm run setup and npm run dev. Tests use npm run verify with Chromium. The first local user creates the owner. No default password. No outbound email, analytics, legal retrieval or hosted AI.
