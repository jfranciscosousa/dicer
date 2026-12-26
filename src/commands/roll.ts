import {
  ApplicationCommandOptionTypes,
  ApplicationCommandTypes,
  InteractionResponseTypes,
} from "discord";
import { z } from "zod";
import { DiceLimitError, rollExpression } from "@/commands/dice.ts";
import { buildCommand, getOptionValue, getUser } from "@/commands/utils.ts";

const ROLL_COMMAND = buildCommand({
  name: "roll",
  dmPermission: true,
  description: "Roll dice.",
  options: [
    {
      name: "expression",
      description: "The expression you want to roll. eg: 1d20 + 8",
      type: ApplicationCommandOptionTypes.String,
      required: true,
    },
  ],
  type: ApplicationCommandTypes.ChatInput,
  buildArguments: (interaction) => {
    const schema = z.object({
      expression: z.string(),
      userId: z.string().or(z.bigint()).transform(BigInt),
    });

    return schema.parse({
      expression: getOptionValue(interaction, "expression"),
      userId: getUser(interaction).id,
    });
  },
  run: ({ expression, userId }) => {
    try {
      const roller = rollExpression(expression);

      return {
        type: InteractionResponseTypes.ChannelMessageWithSource,
        data: {
          content: `<@${userId}> rolled ${roller.output.replace(":", "\n\n")}`,
        },
      };
    } catch (error) {
      if (error instanceof DiceLimitError) {
        return {
          type: InteractionResponseTypes.ChannelMessageWithSource,
          data: {
            content: `Hey <@${userId}>, this expression is too complex. Use at most 500 characters and 100 dice, or simplify its modifiers.`,
          },
        };
      }

      if (error instanceof RangeError) {
        return {
          type: InteractionResponseTypes.ChannelMessageWithSource,
          data: {
            content: `Hey <@${userId}> chill out. That's way too many dice!`,
          },
        };
      }

      throw error;
    }
  },
});

export default ROLL_COMMAND;
