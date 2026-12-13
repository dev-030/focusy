import "server-only";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Database connection.
 * - DATABASE_URL set  → any PostgreSQL server (Neon, RDS, a VPS, Docker…).
 * - DATABASE_URL unset → embedded PostgreSQL (PGlite) stored in .data/pglite,
 *   so development needs no database install. Dev only.
 * Migrations in ./drizzle run automatically on first use.
 */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

async function connect(): Promise<Db> {
  const migrationsFolder = path.join(process.cwd(), "drizzle");

  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const { default: postgres } = await import("postgres");
    const db = drizzle(postgres(process.env.DATABASE_URL, { max: 10 }), { schema });
    await migrate(db, { migrationsFolder });
    return db;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL must be set in production.");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const { mkdir } = await import("node:fs/promises");
  const dataDir = path.join(process.cwd(), ".data");
  await mkdir(dataDir, { recursive: true });
  const db = drizzle(new PGlite(path.join(dataDir, "pglite")), { schema });
  await migrate(db, { migrationsFolder });
  return db;
}

// One connection per server process (survives dev hot reloads).
const globalForDb = globalThis as unknown as { focusyDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  globalForDb.focusyDb ??= connect().catch((err) => {
    globalForDb.focusyDb = undefined;
    throw err;
  });
  return globalForDb.focusyDb;
}

export { schema };
