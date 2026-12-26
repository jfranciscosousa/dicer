import { Context, Hono } from "hono";
import camelcaseKeys from "camelcase-keys";
import {
  Interaction,
  InteractionResponseTypes,
  InteractionTypes,
} from "discord";
import { COMMANDS } from "@/commands.ts";
import getConfig from "@/config.ts";
import HomePage from "@/home_page.tsx";
import { verifyDiscordSignature } from "@/verifyDiscordSignature.ts";

const app = new Hono();

const MAX_BODY_BYTES = 64 * 1024;

async function bot(c: Context) {
  const signature = c.req.header("X-Signature-Ed25519") || "";
  const timestamp = c.req.header("X-Signature-Timestamp") || "";
  if (!/^[0-9a-f]{128}$/i.test(signature) || !/^[0-9]{1,20}$/.test(timestamp)) {
    return c.json({ error: "Invalid request" }, 401);
  }

  const reader = c.req.raw.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => {});
        return c.json({ error: "Request too large" }, 413);
      }
      chunks.push(value);
    }
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const isValid = await verifyDiscordSignature(
    getConfig().DISCORD_PUBLIC_KEY,
    signature,
    timestamp,
    body,
  );

  if (!isValid) {
    return c.json({ error: "Invalid request" }, 401);
  }

  let interaction: Interaction;
  try {
    interaction = camelcaseKeys<Interaction>(
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)),
    );
  } catch {
    return c.json({ error: "Invalid request" }, 400);
  }

  // Handles Discord API pings to validate webhooks
  if (interaction.type === InteractionTypes.Ping) {
    return c.json({
      type: InteractionResponseTypes.Pong,
    });
  }

  const commandName = interaction.data?.name;

  // If somehow we don't have a command name, return a specific error
  if (!commandName) {
    return c.json({
      type: InteractionResponseTypes.ChannelMessageWithSource,
      data: {
        content:
          "Something went wrong. I was not able to find the command name in the payload sent by Discord.",
      },
    });
  }

  const command = COMMANDS[commandName];

  // If somehow, we receive a command for which we have no handlers, return a specific error
  if (!command) {
    return c.json({
      type: InteractionResponseTypes.ChannelMessageWithSource,
      data: {
        content: "Something went wrong. I was not able to find this command.",
      },
    });
  }

  return c.json(await command.handleInteraction(interaction));
}

app.get("/", (c) => c.html(<HomePage />));
app.post("/bot", (c) => bot(c));

export default app;
