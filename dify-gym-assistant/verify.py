#!/usr/bin/env python3
"""Check that every demo turn reached Opik: run with `uv run --with opik python verify.py`.

Reads the Opik connection from the same env vars as the Opik SDK
(OPIK_URL_OVERRIDE, OPIK_WORKSPACE, OPIK_API_KEY). Exits 1 if anything is missing.
"""
import sys

import opik

PROJECT = "dify-gym-assistant"
EXPECTED_TURNS = 5  # keep in sync with QUESTIONS in demo.sh

# search_* reads the project back through the same REST API the Opik UI uses.
client = opik.Opik(project_name=PROJECT)
traces = sorted(client.search_traces(project_name=PROJECT, max_results=200), key=lambda t: t.start_time)
turns = [t for t in traces if t.name == "message"]
print(f"{len(traces)} traces in '{PROJECT}': {len(turns)} chat turns, "
      f"{len(traces) - len(turns)} housekeeping (e.g. generate_conversation_name)")

problems = []
if len(turns) < EXPECTED_TURNS:
    problems.append(f"expected {EXPECTED_TURNS} chat turns, found {len(turns)}")
# Dify forwards the conversation id as the Opik thread id: one conversation, one thread.
if len({t.thread_id for t in turns}) != 1:
    problems.append("chat turns are not grouped into a single thread")

for i, t in enumerate(turns, 1):
    spans = client.search_spans(project_name=PROJECT, trace_id=t.id, max_results=20)
    llm = next((s for s in spans if s.type == "llm"), None)
    usage = (llm.usage or {}) if llm else {}
    if not llm or not usage.get("prompt_tokens"):
        problems.append(f"turn {i}: no llm span with token usage")
        continue
    prompt_in_input = "front-desk assistant for Iron & Bloom" in str(llm.input)
    print(f"  turn {i}: llm span, {usage['prompt_tokens']} prompt / {usage['completion_tokens']} completion tokens,"
          f" system prompt captured={prompt_in_input}, answer={str(t.output)[:60]!r}")
    if not prompt_in_input:
        problems.append(f"turn {i}: system prompt missing from the llm span input")

if problems:
    print("FAILED:\n  " + "\n  ".join(problems))
    sys.exit(1)
print("OK: every turn has its prompt, answer and token usage in Opik.")
