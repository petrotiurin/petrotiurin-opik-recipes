"""Exact-match scoring for the classifier's answer."""

from home_inspection.data import CATEGORIES


def normalize(answer: str) -> str:
    """Lowercase and strip quotes and punctuation, so "Roof." passes but "the roof" does not."""
    return answer.strip().lower().strip(".!\"'` *")


def category_accuracy(dataset_item: dict, llm_output: str) -> float:
    """1.0 if the answer is exactly the labeled category, else 0.0."""
    return 1.0 if normalize(llm_output) == dataset_item["label"] else 0.0


def is_valid_category(answer: str) -> bool:
    return normalize(answer) in CATEGORIES
