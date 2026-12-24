# MW CodePulse

Engineering report dashboard built with Next.js (App Router, TypeScript).
There is no login: anyone with the link can see the pages. It shows sample data with fictional
developers until real data has been saved to the database.

    npm install
    npm run dev     # http://localhost:3000
    npm run build

Pages: Daily / Monthly Report, Developers, Security Alerts, Settings.

## Environment variables

Put them in `.env.local`, and in the host's settings when deployed.

| Name                 | Use                                                     |
| -------------------- | ------------------------------------------------------- |
| `INGEST_TOKEN`       | Secret the scheduled run sends to `/api/reports`.        |
| `DATABASE_URL`       | Neon Postgres. Tables are created on first use.         |

## Getting real data

1. Create a Neon database and set `DATABASE_URL`.
2. Deploy the app. The scheduled run cannot reach `localhost`.
3. Create a Claude scheduled task with your repositories connected and
   `docs/schedule-prompt.md` as its prompt (fill in the repository table). In its
   environment set `DASHBOARD_URL` and `INGEST_TOKEN`, and allow network access
   to the dashboard's domain.

Pages read data only through `lib/data.ts`.
