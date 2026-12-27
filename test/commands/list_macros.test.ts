import { expect, test } from "vitest";
import { env } from "cloudflare:workers";
import { openKv } from "@/kv.ts";
import { assertEquals, assertStringIncludes } from "../assert.ts";
import LIST_MACROS_COMMAND from "@/commands/list_macros.ts";
import { InteractionResponseTypes, InteractionTypes } from "discord";
import { clearKv, setMacro } from "./kv_helpers.ts";

const USER_ID = BigInt(123456789);

const interaction = {
  id: BigInt(1),
  token: "test",
  type: InteractionTypes.ApplicationCommand,
  user: { id: USER_ID, username: "TestUser" },
  data: { name: "list_macros", options: [] },
};

function getContent(result: any): string {
  return result.data.content;
}

test("list_macros - no macros returns empty message", async () => {
  await clearKv();

  const result = await LIST_MACROS_COMMAND.handleInteraction(interaction);

  assertEquals(result.type, InteractionResponseTypes.ChannelMessageWithSource);
  assertStringIncludes(getContent(result), "don't have macros");
  assertStringIncludes(getContent(result), `<@${USER_ID}>`);
});

test("list_macros - lists all macros with names and expressions", async () => {
  await clearKv();
  await setMacro(USER_ID, "attack", "1d20+5");
  await setMacro(USER_ID, "fireball", "8d6");

  const result = await LIST_MACROS_COMMAND.handleInteraction(interaction);

  assertEquals(result.type, InteractionResponseTypes.ChannelMessageWithSource);

  const content = getContent(result);
  assertStringIncludes(content, `<@${USER_ID}>`);
  assertStringIncludes(content, "attack");
  assertStringIncludes(content, "1d20+5");
  assertStringIncludes(content, "fireball");
  assertStringIncludes(content, "8d6");
});

test("list_macros - pages through legacy macros and bounds reply size", async () => {
  await clearKv();
  const db = (env as { DB: D1Database }).DB;
  for (let i = 0; i < 12; i++) {
    await db.prepare("INSERT INTO macros (user_id, macro_name, expression) VALUES (?, ?, ?)")
      .bind(String(USER_ID), `macro${i}`, "x".repeat(4000)).run();
  }
  await setMacro(999n, "private", "1d6");
  const kv = await openKv();
  expect(await kv.listPage(USER_ID)).toHaveLength(6);

  const seen: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 3; page++) {
    const result = await LIST_MACROS_COMMAND.handleInteraction({
      ...interaction,
      data: { name: "list_macros", options: cursor ? [{ name: "cursor", value: cursor }] : [] },
    });
    const content = getContent(result);
    expect(content.length).toBeLessThanOrEqual(2000);
    expect(content).not.toContain("private");
    seen.push(...Array.from(content.matchAll(/- (macro\d+):/g), (match) => match[1]));
    cursor = content.match(/cursor:(m-?\d+)$/)?.[1];
    expect(Boolean(cursor)).toBe(page < 2);
  }
  expect(seen).toEqual(Array.from({ length: 12 }, (_, i) => `macro${i}`).sort());
});

test("list_macros - pages by full legacy names while keeping replies and cursors short", async () => {
  await clearKv();
  const db = (env as { DB: D1Database }).DB;
  const prefix = "😀".repeat(4000);
  for (let i = 5; i >= 0; i--) {
    await db.prepare("INSERT INTO macros (rowid, user_id, macro_name, expression) VALUES (CAST(? AS INTEGER), ?, ?, ?)")
      .bind(String(9223372036854775807n - BigInt(i)), String(USER_ID), `${prefix}${i}`, `${i}${prefix}`).run();
  }
  const content = getContent(await LIST_MACROS_COMMAND.handleInteraction(interaction));
  expect(content.length).toBeLessThanOrEqual(2000);
  expect(content).toContain("…");
  const cursor = content.match(/cursor:(m-?\d+)$/)?.[1];
  expect(cursor).toBe("m9223372036854775803");
  const next = getContent(await LIST_MACROS_COMMAND.handleInteraction({
    ...interaction,
    data: { name: "list_macros", options: [{ name: "cursor", value: cursor }] },
  }));
  expect(next).toContain(": 5😀");
  expect(next).not.toContain(": 4😀");
  expect(next).not.toContain("Next page:");
  const kv = await openKv();
  expect((await kv.get(["macro", USER_ID, `${prefix}4`])).value).toBe(`4${prefix}`);
});

test("list_macros - asks users to restart for old, malformed, or foreign cursors", async () => {
  await clearKv();
  await setMacro(USER_ID, "mine", "1d6");
  await setMacro(999n, "foreign", "2d6");
  const kv = await openKv();
  const [foreign] = await kv.listPage(999n);
  for (const cursor of ["1", "-1", "m" + "1".repeat(20), foreign.cursor]) {
    const result = await LIST_MACROS_COMMAND.handleInteraction({
      ...interaction,
      data: { name: "list_macros", options: [{ name: "cursor", value: cursor }] },
    });
    const content = getContent(result);
    expect(content).toContain("Run /list_macros without a cursor to start again.");
    expect(content).not.toContain("foreign");
  }
});

test("list_macros - only shows macros for the current user", async () => {
  await clearKv();
  await setMacro(USER_ID, "myattack", "1d20");
  await setMacro(BigInt(999), "theirattack", "2d6");

  const result = await LIST_MACROS_COMMAND.handleInteraction(interaction);

  const content = getContent(result);
  assertStringIncludes(content, "myattack");
  assertEquals(content.includes("theirattack"), false);
});
