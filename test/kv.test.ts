import { expect, test } from "vitest";
import { openKv } from "@/kv.ts";
import { clearKv } from "./commands/kv_helpers.ts";

test("D1 preserves large user IDs, overwrites, long strings and user-scoped lists", async () => {
  await clearKv();
  const kv = await openKv();
  const userId = 123456789012345678n;
  const expression = "1d6+".repeat(100) + "1d6";
  await kv.set(["macro", userId, "zeta"], "1d20");
  await kv.set(["macro", userId, "attack"], "1d6");
  await kv.set(["macro", userId, "attack"], expression);
  await kv.set(["macro", userId + 1n, "private"], "2d6");
  expect((await kv.get(["macro", userId, "missing"])).value).toBeNull();
  expect((await kv.get(["macro", userId, "attack"])).value).toBe(expression);
  expect((await kv.get(["macro", userId + 1n, "attack"])).value).toBeNull();
  const records = await kv.listPage(userId);
  expect(records.map(({ macro_name }) => macro_name)).toEqual(["attack", "zeta"]);
  expect(records[0].expression).toBe(expression.slice(0, 181));
  await kv.set(["macro", userId, "quote' ; DROP TABLE macros; --"], "1d6");
  expect((await kv.get(["macro", userId, "zeta"])).value).toBe("1d20");
  kv.close();
});

test("D1 accepts an empty name as a pagination boundary", async () => {
  await clearKv();
  const kv = await openKv();
  const userId = 123n;
  await kv.set(["macro", userId, "é"], "1d6");
  await kv.set(["macro", userId, ""], "2d6");
  const [first] = await kv.listPage(userId);
  expect(first.macro_name).toBe("");
  const next = await kv.listPage(userId, first.cursor);
  expect(next.map(({ macro_name }) => macro_name)).toEqual(["é"]);
});
