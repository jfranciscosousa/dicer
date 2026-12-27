import { expect, test } from "vitest";
import { COMMANDS } from "@/commands.ts";
import { MACRO_LIMIT } from "@/kv.ts";
import { InteractionResponseTypes, InteractionTypes } from "discord";
import { clearKv, getMacro, setMacro } from "./kv_helpers.ts";

const USER_ID = 123456789n;
const OTHER_USER_ID = 987654321n;

function deleteMacro(macroName: string) {
  return COMMANDS.delete_macro.handleInteraction({
    id: 1n,
    token: "test",
    type: InteractionTypes.ApplicationCommand,
    user: { id: USER_ID, username: "TestUser" },
    data: {
      name: "delete_macro",
      options: [{ name: "macro_name", value: macroName }],
    },
  });
}

test("delete_macro - deletes only the exact name for the invoking user", async () => {
  await clearKv();
  await setMacro(USER_ID, "Attack's_1", "1d20");
  await setMacro(USER_ID, "attack's_1", "1d6");
  await setMacro(USER_ID, "Attack'sX1", "1d4");
  await setMacro(OTHER_USER_ID, "Attack's_1", "1d8");

  expect(await deleteMacro("Attack's_1")).toMatchObject({
    type: InteractionResponseTypes.ChannelMessageWithSource,
    data: { content: `<@${USER_ID}> your macro was deleted.` },
  });
  expect(await getMacro(USER_ID, "Attack's_1")).toBeNull();
  expect(await getMacro(USER_ID, "attack's_1")).toBe("1d6");
  expect(await getMacro(USER_ID, "Attack'sX1")).toBe("1d4");
  expect(await getMacro(OTHER_USER_ID, "Attack's_1")).toBe("1d8");
});

test("delete_macro - reports a missing macro even if another user has it", async () => {
  await clearKv();
  await setMacro(OTHER_USER_ID, "attack", "1d8");

  expect(await deleteMacro("attack")).toMatchObject({
    type: InteractionResponseTypes.ChannelMessageWithSource,
    data: { content: `<@${USER_ID}> you do not have a macro with that name.` },
  });
  expect(await getMacro(OTHER_USER_ID, "attack")).toBe("1d8");
});

test("delete_macro - frees a slot for a new macro", async () => {
  await clearKv();
  for (let i = 0; i < MACRO_LIMIT; i++) {
    await setMacro(USER_ID, `name${i}`, "1d6");
  }
  const createMacro = () => COMMANDS.new_macro.handleInteraction({
    id: 1n,
    token: "test",
    type: InteractionTypes.ApplicationCommand,
    user: { id: USER_ID, username: "TestUser" },
    data: {
      name: "new_macro",
      options: [
        { name: "macro_name", value: "extra" },
        { name: "expression", value: "1d8" },
      ],
    },
  });

  expect(await createMacro()).toMatchObject({
    data: { content: expect.stringContaining("/delete_macro") },
  });
  expect(await getMacro(USER_ID, "extra")).toBeNull();
  await deleteMacro("name0");
  await createMacro();
  expect(await getMacro(USER_ID, "extra")).toBe("1d8");
});
