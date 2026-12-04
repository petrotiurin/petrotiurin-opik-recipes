import os

# Offline tests never call the model; a placeholder key lets ChatOpenAI construct.
os.environ.setdefault("OPENAI_API_KEY", "test-key")
