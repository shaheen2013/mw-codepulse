// Used by the scheduled run. POST saves one day; GET lists alerts still open.
import { sameSecret } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { parseIngest } from "@/lib/ingest";
import { readOpenAlerts, saveReport } from "@/lib/store";

const fail = (status: number, error: string | string[]) => Response.json({ error }, { status });

function refuse(request: Request) {
  const token = process.env.INGEST_TOKEN;
  if (!token) return fail(503, "INGEST_TOKEN is not set");
  if (!sameSecret(request.headers.get("authorization") ?? "", `Bearer ${token}`))
    return fail(401, "Wrong or missing token");
  if (!hasDatabase()) return fail(503, "DATABASE_URL is not set");
  return null;
}

export async function GET(request: Request) {
  return refuse(request) ?? Response.json({ openAlerts: await readOpenAlerts() });
}

export async function POST(request: Request) {
  const refused = refuse(request);
  if (refused) return refused;

  const body = await request.json().catch(() => null);
  const result = parseIngest(body);
  if ("errors" in result) return fail(400, result.errors);

  await saveReport(result.data);
  const { date, records, alerts } = result.data;
  return Response.json({ saved: { date, records: records.length, alerts: alerts.length } });
}
