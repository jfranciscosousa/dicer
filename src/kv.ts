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
    async delete(key: MacroKey) {
      const result = await db.prepare(
        "DELETE FROM macros WHERE user_id = ? AND macro_name = ?",
      ).bind(String(key[1]), key[2]).run();
      return result.meta.changes > 0;
    },
    async get<T = string>(key: MacroKey): Promise<{ value: T | null }> {
      const row = await db.prepare(
        "SELECT expression FROM macros WHERE user_id = ? AND macro_name = ?",
      ).bind(String(key[1]), key[2]).first<{ expression: T }>();
      return { value: row?.expression ?? null };
    },
    async listPage(userId: bigint, cursor?: string) {
      const id = String(userId);
      // Resolve the full name in D1 so even a long legacy name has a short cursor.
      const after = cursor === undefined ? "" :
        "AND macro_name > (SELECT macro_name FROM macros WHERE rowid = ?2 AND user_id = ?1) ";
      const query = db.prepare(
        `SELECT 'm' || rowid AS cursor, substr(macro_name, 1, 161) AS macro_name, ` +
          `substr(expression, 1, 181) AS expression FROM macros ` +
          `WHERE user_id = ?1 ${after}ORDER BY macros.macro_name LIMIT 6`,
      );
      const { results } = await (cursor === undefined
        ? query.bind(id)
        : query.bind(id, cursor.slice(1))).all<{
        cursor: string;
        macro_name: string;
        expression: string;
      }>();
      return results;
    },
    close() {},
  };
}
