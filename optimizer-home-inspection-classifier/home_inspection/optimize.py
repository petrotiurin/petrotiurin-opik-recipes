"""Run the Opik Agent Optimizer, save the winner, and read the run back."""

import opik
from opik_optimizer import ChatPrompt, MetaPromptOptimizer

from home_inspection import PROJECT_NAME
from home_inspection.classifier import BASELINE_SYSTEM
from home_inspection.data import FINDINGS
from home_inspection.metric import category_accuracy

MODEL = "openai/gpt-4o-mini"  # LiteLLM naming; classifies and also reasons about failures
DATASET_NAME = "optimizer-home-inspection-findings"
LIBRARY_PROMPT_NAME = "home-inspection-classifier"
MAX_TRIALS = 5  # budget cap: candidate prompts the optimizer may score


def get_dataset(client: opik.Opik) -> opik.Dataset:
    # The dataset is the ground truth the optimizer climbs; Opik dedupes identical
    # rows, so re-runs reuse it. It shows up under Datasets and links to every trial.
    dataset = client.get_or_create_dataset(
        name=DATASET_NAME,
        description="Fictional home-inspection notes labeled roof/plumbing/electrical/structural/cosmetic",
    )
    dataset.insert([{"note": note, "label": label} for note, label in FINDINGS])
    return dataset


def project_link(client: opik.Opik, optimization_id: str) -> str:
    """Project-pinned URL: result.get_run_link() opens in the UI's active project and can look empty."""
    info = client.rest_client.optimizations.get_optimization_by_id(optimization_id)
    base = client.config.url_override.rstrip("/").removesuffix("/api")
    return f"{base}/{client.config.workspace}/projects/{info.project_id}/optimizations/{optimization_id}"


def run() -> None:
    client = opik.Opik()
    dataset = get_dataset(client)

    prompt = ChatPrompt(
        name=LIBRARY_PROMPT_NAME,
        system=BASELINE_SYSTEM,
        user="{note}",  # filled from the dataset's "note" column
        model=MODEL,
    )
    # Prompt library v1 = the baseline, saved first so the library tells the whole story.
    client.create_chat_prompt(
        name=LIBRARY_PROMPT_NAME,
        messages=[
            {"role": "system", "content": BASELINE_SYSTEM},
            {"role": "user", "content": "{{note}}"},
        ],
        change_description="Baseline hand-written prompt (pre-optimization)",
        project_name=PROJECT_NAME,
    )

    # Creates an Optimization run in the project: one experiment per trial (the
    # score curve), plus traces for every classification and reasoning call.
    optimizer = MetaPromptOptimizer(model=MODEL, prompts_per_round=3, seed=42, verbose=1)
    result = optimizer.optimize_prompt(
        prompt=prompt,
        dataset=dataset,
        metric=category_accuracy,
        n_samples=len(FINDINGS),
        max_trials=MAX_TRIALS,
        project_name=PROJECT_NAME,
    )

    initial = result.initial_score or 0.0
    cost = result.llm_cost_total
    print(f"\nbaseline accuracy : {initial:.3f}")
    print(f"best accuracy     : {result.score:.3f}  ({result.score - initial:+.3f})")
    print(f"trials completed  : {result.details.get('trials_completed')}  (budget: {MAX_TRIALS})")
    print(f"total llm cost    : {'$%.4f' % cost if cost is not None else 'unavailable'}")
    print(f"optimization run  : {project_link(client, result.optimization_id)}")

    if result.score > initial:  # only a real gain earns version 2
        messages = result.prompt.get_messages()
        for m in messages:  # optimizer uses {note}; the library uses mustache {{note}}
            m["content"] = m["content"].replace("{note}", "{{note}}")
        # Saves the winner as a new prompt-library version next to the baseline.
        client.create_chat_prompt(
            name=LIBRARY_PROMPT_NAME,
            messages=messages,
            change_description=f"MetaPromptOptimizer winner: accuracy {initial:.3f} -> {result.score:.3f}",
            project_name=PROJECT_NAME,
        )
        print(f"saved the winner to the prompt library as '{LIBRARY_PROMPT_NAME}'")
    else:
        print("no improvement; the library keeps only the baseline")


def trial_scores(client: opik.Opik, optimization_id: str | None = None) -> tuple[str, list[tuple[str, float]]]:
    """Return (optimization id, [(trial name, score)]) for the newest run on our dataset."""
    if optimization_id is None:
        dataset = client.get_dataset(DATASET_NAME)
        page = client.rest_client.optimizations.find_optimizations(dataset_id=dataset.id, size=50)
        newest = max(page.content, key=lambda o: o.created_at)
        optimization_id = newest.id
    # Filter by optimization id, not experiment name: name lookups can raise a SemVer error.
    exps = client.rest_client.experiments.find_experiments(optimization_id=optimization_id, size=100)
    rows = []
    for e in sorted(exps.content, key=lambda e: e.created_at):
        scores = {s.name: s.value for s in (e.feedback_scores or [])}
        if scores:
            rows.append((e.name, next(iter(scores.values()))))
    return optimization_id, rows


def show_winner() -> None:
    client = opik.Opik()
    optimization_id, rows = trial_scores(client)
    print("score per trial (optimizer's search, oldest first):")
    for i, (name, score) in enumerate(rows):
        print(f"  {i:>2}  {score:5.3f}  {'#' * round(score * 40)}")
    print(f"run: {project_link(client, optimization_id)}\n")
    latest = client.get_chat_prompt(LIBRARY_PROMPT_NAME, project_name=PROJECT_NAME)
    print(f"prompt library: '{LIBRARY_PROMPT_NAME}' latest version ({latest.commit})")
    for m in latest.template:
        print(f"[{m['role']}]\n{m['content']}\n")
