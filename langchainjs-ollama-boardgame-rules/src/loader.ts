import { readdirSync, readFileSync } from "node:fs";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { settings } from "./config.js";

/** Read every rulebook (one markdown file per game) as a Document with the game title in metadata. */
export function loadRulebooks(dir: URL = settings.rulesDir): Document[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((file) => {
      const text = readFileSync(new URL(file, dir), "utf8");
      const game = /^#\s+(.+?)\s*(\(|$)/m.exec(text)?.[1] ?? file;
      return new Document({ pageContent: text, metadata: { game, source: file } });
    });
}

/** Split along markdown headings, then prefix each chunk with its game so "the Watchman" still maps to a game. */
export async function splitRulebooks(docs: Document[], chunkSize = settings.chunkSize, chunkOverlap = settings.chunkOverlap) {
  const splitter = RecursiveCharacterTextSplitter.fromLanguage("markdown", { chunkSize, chunkOverlap });
  const chunks = await splitter.splitDocuments(docs);
  return chunks.map(
    (c) => new Document({ pageContent: `[${c.metadata.game}] ${c.pageContent}`, metadata: c.metadata }),
  );
}
