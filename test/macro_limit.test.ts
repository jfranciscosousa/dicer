import { expect, test } from "vitest";
import { MACRO_LIMIT, openKv } from "@/kv.ts";
import { clearKv } from "./commands/kv_helpers.ts";
import { env } from "cloudflare:workers";

test("macro limit rejects new names but permits overwrites and other users", async () => {
  await clearKv();
  const kv = await openKv();
  const user = 123n;
  for (let i = 0; i < MACRO_LIMIT; i++) {
    expect(await kv.set(["macro", user, `name${i}`], "1d6")).toBe(true);
  }
  expect(await kv.set(["macro", user, "extra"], "1d6")).toBe(false);
  expect(await kv.set(["macro", user, "name0"], "1d20")).toBe(true);
  expect((await kv.get(["macro", user, "name0"])).value).toBe("1d20");
  expect(await kv.set(["macro", 456n, "extra"], "1d6")).toBe(true);

  const db = (env as { DB: D1Database }).DB;
  await db.prepare("INSERT INTO macros VALUES (?, ?, ?)").bind(String(user), "legacy", "1d4").run();
  expect(await kv.set(["macro", user, "legacy"], "2d4")).toBe(true);
  expect((await kv.get(["macro", user, "legacy"])).value).toBe("2d4");
  expect(await kv.set(["macro", user, "another"], "1d6")).toBe(false);
});

test("concurrent inserts cannot exceed the limit", async () => {
  await clearKv();
  const kv = await openKv();
  for (let i = 0; i < MACRO_LIMIT - 1; i++) {
    await kv.set(["macro", 789n, `name${i}`], "1d6");
  }
  const results = await Promise.all([
    kv.set(["macro", 789n, "first"], "1d6"),
    kv.set(["macro", 789n, "second"], "1d6"),
  ]);
  expect(results.filter(Boolean)).toHaveLength(1);
});
