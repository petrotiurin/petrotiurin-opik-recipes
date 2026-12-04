import { config } from "dotenv";

// Load .env without overriding variables already set in the shell; also walk up to a repo-root .env.
config({ override: false });
config({ path: "../.env", override: false });

export const settings = {
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434",
  chatModel: process.env.CHAT_MODEL ?? "llama3.2:1b",
  embedModel: process.env.EMBED_MODEL ?? "nomic-embed-text",
  rulesDir: new URL("../data/rules/", import.meta.url),
  chunkSize: 600,
  chunkOverlap: 80,
  topK: 3,
};
