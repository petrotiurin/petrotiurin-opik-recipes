"""A smolagents CodeAgent that answers questions about a weather-station CSV, traced to Opik.

The agent writes and runs pandas code locally. The CSV has three planted
problems (a missing day, a stuck wind sensor, a -999 pressure sentinel).
"""

from pathlib import Path

from dotenv import load_dotenv

PROJECT_NAME = "smolagents-weather-station-analyst"
CSV_PATH = Path(__file__).parent / "data" / "kestrel_ridge_2025.csv"

# Keys come from the repo-root .env (or a local one); never override the shell.
load_dotenv(override=False)
load_dotenv(Path(__file__).parent.parent / ".env", override=False)

from tracing import setup_tracing  # noqa: E402

# Must run before the agent is built so the instrumentor can patch smolagents.
provider = setup_tracing(PROJECT_NAME)

from smolagents import CodeAgent, OpenAIServerModel  # noqa: E402

from station import ground_truth, load  # noqa: E402

BRIEFING = f"""\
You analyse data from Kestrel Ridge, a fictional mountain weather station.
Daily readings for 1 Jan - 31 Mar 2025 are in the CSV at: {CSV_PATH}

Columns: date (YYYY-MM-DD), temp_c, humidity_pct, wind_kph, pressure_hpa, precip_mm.

Load it with pandas and inspect it before trusting it. Answer with concrete
numbers in one or two plain sentences, and mention any data-quality problem
that affects your answer.
"""

QUESTIONS = [
    "What was the average temperature in February, and how many days of "
    "February have a reading?",
    "What was the mean and the maximum wind speed in March? Is any "
    "wind sensor behaviour suspicious? Give the dates.",
    "What was the lowest daily pressure of the quarter, and what does it say "
    "about the barometer?",
]


def build_agent() -> CodeAgent:
    model = OpenAIServerModel(model_id="gpt-4o-mini")
    # pandas is the only import generated code may use beyond smolagents' safe defaults.
    return CodeAgent(tools=[], model=model, additional_authorized_imports=["pandas"], max_steps=6)


def main() -> None:
    agent = build_agent()
    for i, question in enumerate(QUESTIONS, 1):
        print(f"\n{'=' * 72}\nQuestion {i}: {question}\n{'=' * 72}")
        answer = agent.run(BRIEFING + "\nQuestion: " + question)
        print(f"\nAnswer {i}: {answer}")
    if provider:
        # Flush and close the exporter so the final spans reach Opik before exit.
        provider.shutdown()
    print("\nGround truth planted in the CSV:", ground_truth(load(CSV_PATH)))


if __name__ == "__main__":
    main()
