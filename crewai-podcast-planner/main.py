"""Plan one episode of the fictional podcast "Deep Signal" with a CrewAI crew."""

from pathlib import Path

from dotenv import load_dotenv

# Load the repo-root .env without overriding variables already set in the shell.
load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)

from crew import build_crew, load_notes  # noqa: E402


def main() -> None:
    crew = build_crew()
    result = crew.kickoff(inputs={"notes": load_notes()})
    print("\n=== SHOW NOTES ===\n")
    print(result)


if __name__ == "__main__":
    main()
