type MacroKey = readonly [string, bigint, string];

export const MACRO_LIMIT = 100;

let localDatabase: D1Database | undefined;

export function setLocalDatabase(database: D1Database) {
  localDatabase = database;
}

export async function openKv() {
  const db = localDatabase ??
    ((await import("cloudflare:workers")).env as { DB?: D1Database }).DB;
  if (!db) throw new Error("The D1 binding DB is required for macros");

  return {
    async set(key: MacroKey, expression: string) {
      const result = await db.prepare(
        "INSERT INTO macros (user_id, macro_name, expression) " +
          "SELECT ?, ?, ? WHERE " +
          "EXISTS (SELECT 1 FROM macros WHERE user_id = ? AND macro_name = ?) OR " +
          "NOT EXISTS (SELECT 1 FROM macros WHERE user_id = ? LIMIT 1 OFFSET ?) " +
          "ON CONFLICT (user_id, macro_name) DO UPDATE SET expression = excluded.expression",
      ).bind(String(key[1]), key[2], expression, String(key[1]), key[2], String(key[1]), MACRO_LIMIT - 1).run();
      return result.meta.changes > 0;
    },
    async get<T = string>(key: MacroKey): Promise<{ value: T | null }> {
      const row = await db.prepare(
        "SELECT expression FROM macros WHERE user_id = ? AND macro_name = ?",
      ).bind(String(key[1]), key[2]).first<{ expression: T }>();
      return { value: row?.expression ?? null };
    },
    async *list<T = string>({ prefix }: { prefix: readonly [string, bigint] }) {
      const { results } = await db.prepare(
        "SELECT macro_name, expression FROM macros WHERE user_id = ? ORDER BY macro_name COLLATE BINARY",
      ).bind(String(prefix[1])).all<{ macro_name: string; expression: T }>();
      for (const row of results) {
        yield {
          key: ["macro", prefix[1], row.macro_name],
          value: row.expression,
        };
      }
    },
    close() {},
  };
}
