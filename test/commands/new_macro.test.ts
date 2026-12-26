import { test } from "vitest";
import { assertEquals, assertStringIncludes } from "../assert.ts";
import NEW_MACRO_COMMAND from "@/commands/new_macro.ts";
import { InteractionResponseTypes, InteractionTypes } from "discord";
import { clearKv, getMacro, setMacro } from "./kv_helpers.ts";
import { MACRO_LIMIT } from "@/kv.ts";

const USER_ID = BigInt(123456789);

function buildInteraction(macroName: string, expression: string) {
  return {
    id: BigInt(1),
    token: "test",
    type: InteractionTypes.ApplicationCommand,
    user: { id: USER_ID, username: "TestUser" },
    data: {
      name: "new_macro",
      options: [
        { name: "macro_name", value: macroName },
        { name: "expression", value: expression },
      ],
    },
  };
}

function getContent(result: any): string {
  return result.data.content;
}

test("new_macro - creates macro successfully", async () => {
  await clearKv();

  const result = await NEW_MACRO_COMMAND.handleInteraction(
    buildInteraction("attack", "1d20+5"),
  );

  assertEquals(result.type, InteractionResponseTypes.ChannelMessageWithSource);
  assertStringIncludes(getContent(result), `<@${USER_ID}>`);
  assertStringIncludes(getContent(result), "attack");
});

test("new_macro - macro is persisted to KV", async () => {
  await clearKv();

  await NEW_MACRO_COMMAND.handleInteraction(
    buildInteraction("fireball", "8d6"),
  );

  const stored = await getMacro(USER_ID, "fireball");
  assertEquals(stored, "8d6");
});

test("new_macro - overwrites an existing macro", async () => {
  await clearKv();
  await NEW_MACRO_COMMAND.handleInteraction(buildInteraction("attack", "1d20"));
  await NEW_MACRO_COMMAND.handleInteraction(
    buildInteraction("attack", "1d20+5"),
  );
  assertEquals(await getMacro(USER_ID, "attack"), "1d20+5");
});

test("new_macro - explains when the macro limit is reached", async () => {
  await clearKv();
  for (let i = 0; i < MACRO_LIMIT; i++) {
    await setMacro(USER_ID, `name${i}`, "1d6");
  }
  const result = await NEW_MACRO_COMMAND.handleInteraction(buildInteraction("extra", "1d6"));
  assertStringIncludes(getContent(result), "limit of 100 macros");
  assertEquals(await getMacro(USER_ID, "extra"), null);
});

test("new_macro - too many dice returns chill message", async () => {
  await clearKv();

  const result = await NEW_MACRO_COMMAND.handleInteraction(
    buildInteraction("toobig", "10000000d10000000"),
  );

  assertEquals(result.type, InteractionResponseTypes.ChannelMessageWithSource);
  assertStringIncludes(getContent(result), "chill out");
});


test("new_macro - does not save an expression over the limit", async () => {
  await clearKv();
  const result = await NEW_MACRO_COMMAND.handleInteraction(buildInteraction("large", "101d6"));
  assertStringIncludes(getContent(result), "100 dice");
  assertEquals(await getMacro(USER_ID, "large"), null);
});
