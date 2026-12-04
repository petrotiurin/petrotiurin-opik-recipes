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

const rawOpenai = new OpenAI();

/**
 * One traced extraction. track() opens a trace named after the function; type "general" keeps
 * this wrapper from counting as a second, token-less llm span next to the OpenAI call.
 * The input carries the label as a base64 data URL: Opik lifts large base64 media out of
 * trace input into attachments, so the PNG the model saw is previewable on the trace.
 */
export const readLabelTraced = track(
  { name: "read_label", type: "general", projectName: PROJECT_NAME },
  async (input: { labelId: string; image: string }): Promise<NutritionFields> => {
    const png = Buffer.from(input.image.split(",")[1]!, "base64");
    // trackOpenAI wraps the OpenAI client: each completion becomes an llm span with the model, token
    // usage and cost. It does not pick up the surrounding track() context by itself, so pass the
    // current span as `parent`; without it every completion lands as its own separate trace.
    const openai = trackOpenAI(rawOpenai, { client: opik, parent: getTrackContext()?.span });
    return readLabel(openai, png);
  },
) as (input: { labelId: string; image: string }) => Promise<NutritionFields>;

export const labelInput = (spec: LabelSpec): { labelId: string; image: string } => ({
  labelId: spec.id,
  image: `data:image/png;base64,${renderLabel(spec).toString("base64")}`,
});
