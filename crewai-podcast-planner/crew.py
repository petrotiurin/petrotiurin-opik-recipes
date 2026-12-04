"""Three-agent CrewAI crew that plans one episode of a fictional science podcast."""

from pathlib import Path

from crewai import Agent, Crew, Process, Task

MODEL = "gpt-4o-mini"
NOTES_DIR = Path(__file__).resolve().parent / "data" / "notes"


def load_notes(notes_dir: Path = NOTES_DIR) -> str:
    """Concatenate every .md file in the folder, in name order, with a file header."""
    parts = [f"## FILE: {p.name}\n{p.read_text().strip()}" for p in sorted(notes_dir.glob("*.md"))]
    if not parts:
        raise FileNotFoundError(f"no .md notes found in {notes_dir}")
    return "\n\n".join(parts)


def build_crew() -> Crew:
    researcher = Agent(
        role="Episode Researcher",
        goal="Pull the facts an episode needs out of raw notes, with numbers attached.",
        backstory="A careful science journalist who only states what the notes support.",
        llm=MODEL,
    )
    producer = Agent(
        role="Segment Producer",
        goal="Turn research into a timed running order that fits the show format.",
        backstory="A radio producer who counts every second and loves a strong cold open.",
        llm=MODEL,
    )
    writer = Agent(
        role="Show-Notes Writer",
        goal="Write listener-facing show notes from the research and the running order.",
        backstory="A warm, concise writer who never promises what the episode does not deliver.",
        llm=MODEL,
    )

    research = Task(
        name="Research the episode",
        description=(
            "Read the notes below and list the facts for the episode. Use ONLY "
            "these notes; do not invent facts or numbers.\n\nNOTES:\n\n{notes}"
        ),
        expected_output=(
            "6-8 bullets: the core phenomenon, the guest, one surprising finding, "
            "listener questions, and the show format. Every bullet keeps its number."
        ),
        agent=researcher,
    )
    running_order = Task(
        name="Plan the running order",
        description=(
            "Using the research, plan the episode as a timed running order that "
            "adds up to the total length in the show format. Include the ad breaks "
            "and the Ask the Expert slot."
        ),
        expected_output=(
            "A table or list of segments, each with a title, a start-end time, "
            "and a one-line description. Times must add up to the full length."
        ),
        agent=producer,
        context=[research],
    )
    show_notes = Task(
        name="Write the show notes",
        description=(
            "Write the show notes for listeners from the research and the running "
            "order: a hook, a short summary, a timestamped segment list, and credits."
        ),
        expected_output="Under 250 words of markdown with four sections: Hook, Summary, Timestamps, Credits.",
        agent=writer,
        context=[research, running_order],
    )

    return Crew(
        agents=[researcher, producer, writer],
        tasks=[research, running_order, show_notes],
        process=Process.sequential,
    )
