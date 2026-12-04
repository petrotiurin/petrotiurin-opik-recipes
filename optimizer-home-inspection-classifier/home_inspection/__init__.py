"""Classify home-inspection findings from inspector notes."""

import os

PROJECT_NAME = "optimizer-home-inspection-classifier"

# Pin the Opik project before anything imports opik: every trace, dataset,
# optimization run and prompt then lands here, not in the account's default project.
os.environ["OPIK_PROJECT_NAME"] = PROJECT_NAME
