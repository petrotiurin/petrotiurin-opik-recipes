"""Opik tracing for smolagents over OpenTelemetry."""

import os

from openinference.instrumentation.smolagents import SmolagentsInstrumentor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor


class ProviderTaggingExporter(OTLPSpanExporter):
    """OTLP exporter that adds gen_ai.system, the attribute Opik reads as provider.

    The instrumentor sets only the model name, and ended spans are immutable, so the
    attribute is added just before export by swapping in a plain attribute dict.
    """

    def __init__(self, *args, llm_provider: str, **kwargs):
        super().__init__(*args, **kwargs)
        self.llm_provider = llm_provider

    def export(self, spans):
        for span in spans:
            if "llm.model_name" in (span.attributes or {}):
                span._attributes = {**span.attributes, "gen_ai.system": self.llm_provider}
        return super().export(spans)


def otlp_settings(project: str, env=os.environ) -> tuple[str, dict[str, str]]:
    """Build Opik's OTLP traces endpoint and headers from the environment."""
    base = env.get("OPIK_URL_OVERRIDE", "http://localhost:5173/api/").rstrip("/")
    # projectName routes every span into one named Opik project; without it they go to "Default Project".
    headers = {"Comet-Workspace": env.get("OPIK_WORKSPACE", "default"), "projectName": project}
    if env.get("OPIK_API_KEY"):  # only authenticated deployments (Opik Cloud, secured installs)
        headers["Authorization"] = env["OPIK_API_KEY"]
    return f"{base}/v1/private/otel/v1/traces", headers


def setup_tracing(project: str) -> TracerProvider | None:
    """Instrument smolagents and export to Opik; no-op when OPIK_TRACK_DISABLE is set."""
    if os.getenv("OPIK_TRACK_DISABLE", "").lower() in ("1", "true", "yes"):
        return None
    endpoint, headers = otlp_settings(project)
    provider = TracerProvider()
    # SimpleSpanProcessor exports each span as it ends, so nothing is lost if a run crashes.
    provider.add_span_processor(SimpleSpanProcessor(ProviderTaggingExporter(endpoint=endpoint, headers=headers, llm_provider="openai"))
    )  # provider tag: without it Opik cannot price the llm spans (model set, cost null)
    # The instrumentor patches smolagents: run -> step -> model.generate become nested spans
    # carrying the generated code, the execution logs and token usage.
    SmolagentsInstrumentor().instrument(tracer_provider=provider)
    return provider
