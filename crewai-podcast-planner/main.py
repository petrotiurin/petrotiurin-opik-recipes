"""Plan one episode of the fictional podcast "Deep Signal" with a CrewAI crew."""

from pathlib import Path

from dotenv import load_dotenv

# Load the repo-root .env without overriding variables already set in the shell.
load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)

import opik  # noqa: E402
from opik.integrations.crewai import track_crewai  # noqa: E402

from crew import build_crew, load_notes  # noqa: E402

PROJECT = "crewai-podcast-planner"


def main() -> None:
    crew = build_crew()
    # track_crewai patches the crew: each kickoff becomes ONE trace in the project, with
    # task/agent subtrees and llm spans carrying token usage and cost. Call before kickoff.
    track_crewai(project_name=PROJECT, crew=crew)
    result = crew.kickoff(inputs={"notes": load_notes()})
    print("\n=== SHOW NOTES ===\n")
    print(result)
    # Flush so the short-lived process doesn't exit before the traces are sent.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
