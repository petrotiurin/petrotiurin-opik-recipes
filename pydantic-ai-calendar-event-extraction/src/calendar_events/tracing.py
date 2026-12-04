"""Opik tracing for Pydantic AI through its OpenTelemetry (Logfire) bridge."""

import os

PROJECT_NAME = "pydantic-ai-calendar-event-extraction"


def otlp_settings(env: dict[str, str]) -> dict[str, str]:
    """Build the OTLP exporter env vars from the Opik settings in `env`."""
    base = env.get("OPIK_URL_OVERRIDE", "http://localhost:5173/api/").rstrip("/")
    headers = [f"Comet-Workspace={env.get('OPIK_WORKSPACE', 'default')}", f"projectName={PROJECT_NAME}"]
    if env.get("OPIK_API_KEY"):  # only authenticated deployments (Opik Cloud) need this
        headers.insert(0, f"Authorization={env['OPIK_API_KEY']}")
    return {
        "OTEL_EXPORTER_OTLP_ENDPOINT": f"{base}/v1/private/otel",
        "OTEL_EXPORTER_OTLP_HEADERS": ",".join(headers),
        "OTEL_METRICS_EXPORTER": "none",
    }


def setup_tracing() -> None:
    """Send Pydantic AI's spans to Opik. Call once, before the first agent run."""
    # Sets the Opik project for the SDK; the OTLP projectName header does the same for OTel spans.
    os.environ["OPIK_PROJECT_NAME"] = PROJECT_NAME
    # Pydantic AI has no Opik callback: it emits OpenTelemetry spans, and these
    # variables point the OTLP exporter at Opik's /otel endpoint and project.
    os.environ.update(otlp_settings(dict(os.environ)))

    import logfire
    from opik.integrations.otel import OpikSpanProcessor

    # OpikSpanProcessor attaches the agent's spans to the surrounding @opik.track
    # trace, so each email is ONE trace with invoke_agent and the model call nested.
    logfire.configure(
        send_to_logfire=False,
        console=False,
        additional_span_processors=[OpikSpanProcessor()],
    )
    # instrument_pydantic_ai makes every agent run emit spans (llm calls with usage).
    logfire.instrument_pydantic_ai()


def flush() -> None:
    """Push buffered spans and traces to Opik; without it a short script exits first."""
    import logfire
    import opik

    logfire.force_flush()
    opik.flush_tracker()
