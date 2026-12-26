import { Dice, DiceRoller, Parser, RollGroup } from "dice-roller";

const MAX_EXPRESSION_LENGTH = 500;
const MAX_DICE = 100;
const MAX_ROLLS = 100_000;

export class DiceLimitError extends Error {}

export function rollExpression(expression: string): DiceRoller {
  if (expression.length > MAX_EXPRESSION_LENGTH) throw new DiceLimitError();

  let dice = 0;
  let rolls = 0;
  function count(items: unknown[]): void {
    for (const item of items) {
      if (item instanceof Dice.StandardDice) {
        dice += item.qty;
        let possibleRolls = item.qty;
        for (const modifier of item.modifiers?.values() ?? []) {
          if (modifier.name === "explode" || modifier.name === "re-roll") {
            possibleRolls *= modifier.maxIterations + 1;
          } else if (modifier.name === "unique") {
            possibleRolls *= possibleRolls * (modifier.maxIterations + 1);
          }
        }
        rolls += possibleRolls;
      } else if (item instanceof RollGroup) {
        for (const group of item.expressions) count(group);
      }
    }
  }
  count(Parser.parse(expression));
  if (dice > MAX_DICE || rolls > MAX_ROLLS) throw new DiceLimitError();

  const roller = new DiceRoller();
  roller.roll(expression);
  return roller;
}
