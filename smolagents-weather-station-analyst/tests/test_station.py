import os
from datetime import date

os.environ["OPIK_TRACK_DISABLE"] = "true"  # tests must never send traces

import main  # noqa: E402
import station  # noqa: E402
from tracing import otlp_settings, setup_tracing  # noqa: E402


def test_ground_truth_finds_planted_anomalies():
    gt = station.ground_truth(station.load(main.CSV_PATH))
    assert gt["missing_days"] == ["2025-02-14"]
    assert gt["stuck_wind"] == [("2025-03-03", "2025-03-09")]
    assert gt["pressure_sentinels"] == ["2025-01-22"]


def test_stuck_runs_ignores_short_repeats():
    import pandas as pd

    df = pd.DataFrame({"date": pd.date_range("2025-01-01", periods=6), "v": [1, 1, 2, 3, 3, 3]})
    assert station.stuck_runs(df, "v", min_len=3) == [(date(2025, 1, 4), date(2025, 1, 6))]


def test_otlp_settings_local_and_authenticated():
    url, headers = otlp_settings("p", env={})
    assert url == "http://localhost:5173/api/v1/private/otel/v1/traces"
    assert headers == {"Comet-Workspace": "default", "projectName": "p"}
    _, headers = otlp_settings("p", env={"OPIK_API_KEY": "k", "OPIK_WORKSPACE": "w"})
    assert headers["Authorization"] == "k" and headers["Comet-Workspace"] == "w"


def test_tracing_disabled_and_agent_builds_without_keys(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "dummy")
    assert setup_tracing("p") is None  # instrumentation skipped, so no spans leave the process
    agent = main.build_agent()
    assert "pandas" in agent.authorized_imports


def test_exporter_tags_model_spans_with_provider(monkeypatch):
    from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
    from opentelemetry.sdk.trace import TracerProvider
    from opentelemetry.sdk.trace.export import SimpleSpanProcessor

    from tracing import ProviderTaggingExporter

    seen = []
    monkeypatch.setattr(OTLPSpanExporter, "export", lambda self, spans: seen.extend(spans))
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(ProviderTaggingExporter(llm_provider="openai")))
    tracer = provider.get_tracer("t")
    with tracer.start_as_current_span("llm") as span:
        span.set_attribute("llm.model_name", "gpt-4o-mini")
    with tracer.start_as_current_span("step"):
        pass
    by_name = {s.name: dict(s.attributes) for s in seen}
    assert by_name["llm"]["gen_ai.system"] == "openai"
    assert "gen_ai.system" not in by_name["step"]
