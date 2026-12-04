"""Dataset and experiments: score the guide with Hallucination and ContextPrecision."""

import opik
from opik.evaluation import evaluate
from opik.evaluation.metrics import ContextPrecision, Hallucination

from guide import PROJECT_NAME, make_app

DATASET_ITEMS = [
    {"question": "What time does the museum close on a normal Saturday?",
     "expected_output": "The museum closes at 17:00, with last entry at 16:15."},
    {"question": "Is there a late opening and what time does it end?",
     "expected_output": "On the first Thursday of each month the museum stays open until 20:00 for Late Lights evenings."},
    {"question": "Can a wheelchair user visit the Navigator's Study?",
     "expected_output": "Not always: the doorway is 78 cm wide, so larger wheelchairs cannot enter, and a video tour is shown on a screen outside."},
    {"question": "When are the Quiet Mornings and what is changed during them?",
     "expected_output": "Every Wednesday from 10:00 to 12:00; audio loops are muted and lighting is raised."},
    {"question": "How much is the Lantern keeper's tour and which day does it run?",
     "expected_output": "It costs 8 pounds on top of entry and runs on Saturdays at 13:00."},
    {"question": "How do I book a school group session and how far ahead?",
     "expected_output": "Through the education office, at least three weeks ahead; the 60-minute session in the Tide Table Room is free."},
    {"question": "Can I rent an audio guide in Italian?",
     "expected_output": "I don't know: the guide lists English, French, German and Spanish only."},
]


def run_experiment(dataset, k: int):
    app = make_app(k=k)

    def task(item: dict) -> dict:
        result = app.invoke({"question": item["question"]})
        # "context" feeds both judges: they grade the answer against what was retrieved.
        return {"output": result["answer"], "context": result["context"]}

    # evaluate() runs the task per dataset item and logs an experiment with one score
    # column per metric; each item's trace is linked to its experiment row.
    return evaluate(
        dataset=dataset,
        task=task,
        scoring_metrics=[Hallucination(), ContextPrecision()],
        scoring_key_mapping={"input": "question"},
        experiment_name=f"guide-top{k}",
        task_threads=4,
    )


def run_all(ks=(3, 1)) -> None:
    client = opik.Opik(project_name=PROJECT_NAME)
    # get_or_create + insert: the dataset appears under Datasets and re-runs don't duplicate items.
    dataset = client.get_or_create_dataset(name=PROJECT_NAME)
    dataset.insert(DATASET_ITEMS)
    for k in ks:
        evaluation = run_experiment(dataset, k)
        scores = evaluation.aggregate_evaluation_scores().aggregated_scores
        summary = ", ".join(f"{n}={s.mean:.2f}" for n, s in scores.items())
        print(f"guide-top{k}: {summary}")
