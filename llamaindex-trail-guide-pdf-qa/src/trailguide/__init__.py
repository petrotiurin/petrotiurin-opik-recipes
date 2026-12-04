"""Q&A over trail-guide PDFs for the fictional Alder Ridge National Park."""

import os
import pathlib

PROJECT_NAME = "llamaindex-trail-guide-pdf-qa"
ROOT = pathlib.Path(__file__).parents[2]
PDF_DIR = ROOT / "data" / "pdfs"
STORAGE_DIR = ROOT / "storage"

# Every trace and test-suite run lands in this Opik project; set before opik is imported.
os.environ.setdefault("OPIK_PROJECT_NAME", PROJECT_NAME)
