// Pure attribute rewrite from VoltAgent's names to the OpenTelemetry GenAI conventions.
export type Attrs = Record<string, unknown>;

/**
 * Provider id Opik prices against. VoltAgent's llm.model carries no provider
 * ("gpt-4o-mini"), so unless llm.provider is set we infer it from the model name.
 */
export function providerOf(attrs: Attrs): string | undefined {
  const explicit = attrs["llm.provider"];
  if (typeof explicit === "string" && explicit) return explicit.split(".")[0];
  const model = modelOf(attrs) ?? "";
  if (/^(gpt|o\d|chatgpt)/.test(model)) return "openai";
  if (model.startsWith("claude")) return "anthropic";
  if (model.startsWith("gemini")) return "google_ai";
  return undefined;
}

/** Strip the router prefix: "openai/gpt-4o-mini" -> "gpt-4o-mini". */
export function modelOf(attrs: Attrs): string | undefined {
  const raw = attrs["llm.model"];
  return typeof raw === "string" ? raw.split("/").pop() : undefined;
}

/** Mutates the span attributes in place so Opik's OTel ingestion recognizes them. */
export function mapToGenAI(attrs: Attrs): Attrs {
  if (attrs["span.type"] === "llm") {
    const model = modelOf(attrs);
    if (model) attrs["gen_ai.request.model"] = model;
    const provider = providerOf(attrs);
    if (provider) attrs["gen_ai.provider.name"] = provider;
    for (const key of ["prompt_tokens", "completion_tokens", "total_tokens"]) {
      const value = attrs[`llm.usage.${key}`];
      if (value !== undefined) attrs[`gen_ai.usage.${key}`] = value;
    }
  } else if (attrs["span.type"] === "tool") {
    // Tool-call arguments become the span input; the Zod schema dump is noise.
    attrs["gen_ai.tool.call.arguments"] = attrs["input"] ?? "{}";
    delete attrs["input"];
    delete attrs["tool.parameters"];
  }
  return attrs;
}
