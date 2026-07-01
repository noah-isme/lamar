import mammoth from "mammoth";

export async function extractDocxText(input: Uint8Array): Promise<string> {
  const result = await mammoth.extractRawText({
    buffer: Buffer.from(input)
  });

  return result.value.trim();
}
