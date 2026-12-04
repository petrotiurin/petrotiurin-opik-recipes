"""Keep the art-direction brief in the Opik prompt library (exactly v1 and v2)."""

import opik
from opik import Opik, Prompt, PromptType

from storybook.briefs import BRIEF_V1, BRIEF_V2, PROMPT_NAME, V2_CHANGE_DESCRIPTION


def ensure_brief_versions(client: Opik, project_name: str) -> dict[str, Prompt]:
    """Register v1 and v2 if needed, then read both back from the library.

    create_prompt only adds a version when the text differs from the latest one,
    so v1 is created only for a brand-new prompt and v2 is a no-op on re-runs.
    """
    common = dict(
        name=PROMPT_NAME,
        type=PromptType.MUSTACHE,
        tags=["illustration", "art-direction"],
        project_name=project_name,
    )
    if client.get_prompt(PROMPT_NAME, project_name=project_name) is None:
        # Creates the prompt in the library with its first version (v1).
        client.create_prompt(
            prompt=BRIEF_V1, change_description="Initial brief: title, page, scene", **common
        )
    # A changed template becomes v2; the library keeps v1 and shows the diff in the UI.
    client.create_prompt(prompt=BRIEF_V2, change_description=V2_CHANGE_DESCRIPTION, **common)
    return {
        v: client.get_prompt(PROMPT_NAME, version=v, project_name=project_name, no_cache=True)
        for v in ("v1", "v2")
    }
