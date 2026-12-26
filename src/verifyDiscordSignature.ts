function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

export async function verifyDiscordSignature(
  publicKey: string,
  signature: string,
  timestamp: string,
  body: string | Uint8Array<ArrayBuffer>,
): Promise<boolean> {
  if (!/^[0-9a-f]{128}$/i.test(signature) || !timestamp) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    hexToBytes(publicKey),
    { name: "Ed25519" },
    false,
    ["verify"],
  );
  const prefix = new TextEncoder().encode(timestamp);
  const payload = typeof body === "string" ? new TextEncoder().encode(body) : body;
  const message = new Uint8Array(prefix.length + payload.length);
  message.set(prefix);
  message.set(payload, prefix.length);
  return crypto.subtle.verify("Ed25519", key, hexToBytes(signature), message);
}
