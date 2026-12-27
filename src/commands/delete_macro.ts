import { buildCommand, getOptionValue, getUser } from "@/commands/utils.ts";
import { openKv } from "@/kv.ts";
import {
  ApplicationCommandOptionTypes,
  ApplicationCommandTypes,
  InteractionResponseTypes,
} from "discord";
import { z } from "zod";

const DELETE_MACRO_COMMAND = buildCommand({
  name: "delete_macro",
  dmPermission: true,
  description: "Delete one of your saved macros.",
  type: ApplicationCommandTypes.ChatInput,
  options: [
    {
      name: "macro_name",
      description: "The exact name of the macro to delete.",
      type: ApplicationCommandOptionTypes.String,
      required: true,
    },
  ],
  buildArguments: (interaction) => {
    const schema = z.object({
      macroName: z.string(),
      userId: z.string().or(z.bigint()).transform(BigInt),
    });

    return schema.parse({
      macroName: getOptionValue(interaction, "macro_name"),
      userId: getUser(interaction).id,
    });
  },
  run: async ({ macroName, userId }) => {
    const kv = await openKv();
    const deleted = await kv.delete(["macro", userId, macroName]);
    kv.close();

    return {
      type: InteractionResponseTypes.ChannelMessageWithSource,
      data: {
        content: deleted
          ? `<@${userId}> your macro was deleted.`
          : `<@${userId}> you do not have a macro with that name.`,
      },
    };
  },
});

export default DELETE_MACRO_COMMAND;
