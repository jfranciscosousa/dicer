import { expect, test } from "vitest";
import { DiceRoll } from "dice-roller";
import { DiceLimitError, rollExpression } from "@/commands/dice.ts";

test.each([
  ["2 + 3 * 4", 14],
  ["2 * 5 % 3", 1],
  ["10 % 3 * 2", 2],
  ["2 ** 3", 8],
  ["floor(7 / 2) + abs(-2)", 5],
  ["max(2, 3) + min(4, 5)", 7],
  ["(1 + 1)d1 + 3", 5],
  ["4d1kh3", 3],
  ["d%min100", 100],
])("dice notation %s retains its total", (notation, total) => {
  expect(rollExpression(notation).log[0].total).toBe(total);
});

test.each([
  'a = {}',
  'a.constructor',
  'a["constructor"]',
  'import("fs")',
])("dice notation rejects object access and arbitrary expressions: %s", (notation) => {
  expect(() => new DiceRoll(notation)).toThrow();
});


test.each([
  "101d6",
  "60d6 + 41d6",
  "{60d6, 41d6}kh1",
  "(50 + 51)d6",
  "1d6!r<2",
  "1".repeat(501),
])("rejects expressions over the evaluation budget: %s", (notation) => {
  expect(() => rollExpression(notation)).toThrow(DiceLimitError);
});

test("supports ordinary exploding and reroll modifiers", () => {
  expect(() => rollExpression("4d6! + 4d6r<2")).not.toThrow();
});
