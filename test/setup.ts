import { env } from "cloudflare:workers";
import schema from "../migrations/0001_macros.sql?raw";

const { DB } = env as { DB: D1Database };

// Test files share one Worker, so each file must start with an empty table.
await DB.exec("DROP TABLE IF EXISTS macros");
await DB.exec(schema.replaceAll("\n", " "));
