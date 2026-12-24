// The only file that talks to the database driver.
import { neon } from "@neondatabase/serverless";

export const hasDatabase = () => Boolean(process.env.DATABASE_URL);

export type Statement = [text: string, params?: unknown[]];
export type Row = Record<string, unknown>;

/** Runs the statements in one transaction and returns the rows of each. */
export async function transaction(statements: Statement[]): Promise<Row[][]> {
  const sql = neon(process.env.DATABASE_URL!);
  const results = await sql.transaction(statements.map(([text, params]) => sql.query(text, params)));
  return results as Row[][];
}
