"""Check what the last run left in Opik: traces, spans, cost, attachments, prompt versions.

Run: uv run python verify.py
"""

import base64
import os

import opik
from dotenv import load_dotenv

from storybook.briefs import PROMPT_NAME
from storybook.cli import PROJECT

load_dotenv(override=False)
client = opik.Opik(project_name=PROJECT)
client.flush()

traces = client.search_traces(project_name=PROJECT, max_results=50)
print(f"traces in {PROJECT}: {len(traces)}")

# The attachments API wants the base64 of the Opik API URL as `path`.
api_url = os.environ.get("OPIK_URL_OVERRIDE") or client.config.url_override
path = base64.b64encode(api_url.encode()).decode()
project_id = client.rest_client.projects.retrieve_project(name=PROJECT).id

for t in sorted((t for t in traces if t.metadata), key=lambda t: t.start_time):
    spans = client.search_spans(project_name=PROJECT, trace_id=t.id)
    llm = [s for s in spans if s.type == "llm"]
    atts = client.rest_client.attachments.attachment_list(
        project_id=project_id, entity_type="trace", entity_id=t.id, path=path
    ).content
    names = [a.file_name for a in atts]
    cost = sum(s.total_estimated_cost or 0 for s in llm)
    tokens = sum((s.usage or {}).get("total_tokens", 0) for s in llm)
    print(
        f"  {t.metadata['brief_version']} page {t.metadata['page']}: "
        f"spans={[(s.name, s.type) for s in spans]} tokens={tokens} cost=${cost:.4f} "
        f"attachments={names} prompt_linked={bool(getattr(t, 'prompt_versions', None) or (t.metadata or {}).get('opik_prompts'))}"
    )

versions = client.get_prompt_history(PROMPT_NAME, project_name=PROJECT)
print(f"prompt {PROMPT_NAME!r}: {len(versions)} versions")
for v in reversed(versions):
    print(f"  {v.commit}: {len(v.prompt)} chars, mentions no-text rule: {'no text' in v.prompt}")
