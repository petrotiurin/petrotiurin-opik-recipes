import "./env.js";
import OpenAI from "openai";
import { Opik, getTrackContext, track } from "opik";
import { trackOpenAI } from "opik-openai";
import { readLabel, type NutritionFields } from "./extract.js";
import type { LabelSpec } from "./labels.js";
import { renderLabel } from "./render.js";

export const PROJECT_NAME = "openai-ts-nutrition-labels";

// One client pinned to this project: a shared Opik config may name another default project,
// and traces would silently land there. URL, workspace and key come from the environment.
export const opik = new Opik({ projectName: PROJECT_NAME });

export type LabelInput = { labelId: string; image: string };

/**
 * Build the traced extraction function around an OpenAI client. track() opens a trace named
 * after the function; type "general" keeps this wrapper from counting as a second, token-less
 * llm span next to the OpenAI call. The input carries the label as a base64 data URL: Opik lifts
 * base64 media out of trace and span input into attachments, so the PNG the model saw is
 * previewable on the trace.
 */
export function createLabelReader(client: OpenAI): (input: LabelInput) => Promise<NutritionFields> {
  return track(
    { name: "read_label", type: "general", projectName: PROJECT_NAME },
    async (input: LabelInput): Promise<NutritionFields> => {
      const png = Buffer.from(input.image.split(",")[1]!, "base64");
      // trackOpenAI wraps the OpenAI client: each completion becomes an llm span with the model,
      // token usage and cost. It does not pick up the surrounding track() context by itself, so
      // pass the current span as `parent`; without it every completion is its own separate trace.
      const traced = trackOpenAI(client, { client: opik, parent: getTrackContext()?.span });
      return readLabel(traced, png);
    },
  ) as (input: LabelInput) => Promise<NutritionFields>;
}

export const labelInput = (spec: LabelSpec): LabelInput => ({
  labelId: spec.id,
  image: `data:image/png;base64,${renderLabel(spec).toString("base64")}`,
});
