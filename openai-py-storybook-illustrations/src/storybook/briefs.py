"""Art-direction briefs for the book, as {{mustache}} templates, and their renderer."""

import re

PROMPT_NAME = "storybook-art-direction"

# v1: just says what is on the page.
BRIEF_V1 = (
    "An illustration for the children's picture book \"{{title}}\", page {{page_number}}. "
    "{{scene}}"
)

# v2: adds the art director's rules (character sheet, palette, no lettering, caption space).
BRIEF_V2 = (
    "An illustration for the children's picture book \"{{title}}\", page {{page_number}}.\n"
    "Scene: {{scene}}\n"
    "Main character, drawn the same way on every page: {{character_sheet}}\n"
    "Style: soft gouache painting, warm dusk palette of deep teal, plum and amber.\n"
    "Rules: no text, letters or signs anywhere in the image. "
    "Keep the bottom third calm and uncluttered so a caption can be printed there."
)

V2_CHANGE_DESCRIPTION = (
    "Add character sheet, gouache palette, no-lettering rule and caption space"
)


def render(template: str, **variables: str | int) -> str:
    """Fill {{name}} placeholders; unknown placeholders are left as they are."""
    return re.sub(
        r"\{\{\s*(\w+)\s*\}\}",
        lambda m: str(variables.get(m.group(1), m.group(0))),
        template,
    )
