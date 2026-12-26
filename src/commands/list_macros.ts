import { buildCommand, getOptionValue, getUser } from "@/commands/utils.ts";
import { openKv } from "@/kv.ts";
import {
  ApplicationCommandOptionTypes,
  ApplicationCommandTypes,
  InteractionResponseTypes,
} from "discord";
import { z } from "zod";

const LIST_MACROS_COMMAND = buildCommand({
  name: "list_macros",
  dmPermission: true,
  description: "List your macros.",
  type: ApplicationCommandTypes.ChatInput,
  options: [{
    name: "cursor",
    description: "The cursor from the previous page.",
    type: ApplicationCommandOptionTypes.String,
    required: false,
  }],
  buildArguments: (interaction) => {
    const schema = z.object({
      userId: z.string().or(z.bigint()).transform(BigInt),
      cursor: z.string().regex(/^-?\d{1,19}$/).optional(),
    });

    return schema.parse({
      userId: getUser(interaction).id,
      cursor: getOptionValue(interaction, "cursor"),
    });
  },
  run: async ({ userId, cursor }) => {
    const kv = await openKv();
    const rows = await kv.listPage(userId, cursor);
    kv.close();

    if (!rows.length) {
      return {
        type: InteractionResponseTypes.ChannelMessageWithSource,
        data: {
          content: cursor === undefined
            ? `You don't have macros yet <@${userId}>. Please create one first.`
            : `There are no more macros for <@${userId}>.`,
        },
      };
    }

    const macros = rows.slice(0, 5);
    const truncate = (value: string, limit: number) =>
      value.length > limit ? `${value.slice(0, limit)}…` : value;
    const entries = macros.map(({ macro_name, expression }) =>
      `- ${truncate(macro_name, 160)}: ${truncate(expression, 180)}`
    ).join("\n");
    const next = rows.length > 5
      ? `\nNext page: use /list_macros cursor:${macros[macros.length - 1].cursor}`
      : "";

    return {
      type: InteractionResponseTypes.ChannelMessageWithSource,
      data: { content: `<@${userId}> these are your macros:\n\n${entries}${next}` },
    };
  },
});

export default LIST_MACROS_COMMAND;
