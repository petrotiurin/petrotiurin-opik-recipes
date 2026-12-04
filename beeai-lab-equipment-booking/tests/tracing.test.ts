import { afterEach, expect, it } from "vitest";
import { annotateSpans, setupTracing, trackingDisabled } from "../src/tracing.js";

afterEach(() => delete process.env.OPIK_TRACK_DISABLE);

it("starts no exporter when OPIK_TRACK_DISABLE=true", async () => {
  process.env.OPIK_TRACK_DISABLE = "true";
  expect(trackingDisabled()).toBe(true);
  await expect(setupTracing().shutdown()).resolves.toBeUndefined();
});

it("annotateSpans sets provider, model and tool type without touching other spans", () => {
  const mk = (kind: string) => ({ attributes: { "openinference.span.kind": kind } }) as never;
  const [llm, tool, agent] = [mk("LLM"), mk("TOOL"), mk("AGENT")] as { attributes: Record<string, string> }[];
  annotateSpans([llm, tool, agent] as never, "gpt-4o-mini");
  expect(llm!.attributes).toMatchObject({ "gen_ai.system": "openai", "gen_ai.request.model": "gpt-4o-mini" });
  expect(tool!.attributes["opik.span_type"]).toBe("tool");
  expect(Object.keys(agent!.attributes)).toEqual(["openinference.span.kind"]);
});
