"""Offline tests: no provider keys, no Opik traffic."""

import json

from logs import RADIO_LOGS
import pipeline


def test_parse_incidents_normalises_and_drops_malformed():
    raw = json.dumps({"incidents": [
        {"location": " Blue Heron ", "severity": "Moderate", "resources_dispatched": ["toboggan", " ", "clinic"]},
        {"location": "Nowhere", "severity": "scary", "resources_dispatched": []},
        {"location": "", "severity": "minor", "resources_dispatched": []},
        {"location": "Terrain park", "severity": "minor", "resources_dispatched": None},
    ]})
    assert pipeline.parse_incidents(raw) == [
        {"location": "Blue Heron", "severity": "moderate", "resources_dispatched": ["toboggan", "clinic"]},
        {"location": "Terrain park", "severity": "minor", "resources_dispatched": []},
    ]


def test_parse_incidents_empty():
    assert pipeline.parse_incidents("{}") == []


def test_logs_use_two_or_more_voices_each():
    for log in RADIO_LOGS:
        assert len({voice for _, voice, _ in log["turns"]}) >= 2


class _Stub:
    class chat:
        class completions:
            @staticmethod
            def create(**kwargs):
                msg = type("M", (), {"content": '{"incidents": [{"location": "A", "severity": "minor", "resources_dispatched": []}]}'})
                return type("R", (), {"choices": [type("C", (), {"message": msg})]})


def test_traced_extract_runs_with_tracking_disabled(monkeypatch):
    # @opik.track must not get in the way when OPIK_TRACK_DISABLE=true.
    monkeypatch.setattr(pipeline, "get_client", lambda: _Stub)
    assert pipeline.extract_incidents("anything")[0]["location"] == "A"


def test_synthesize_audio_joins_segments(tmp_path, monkeypatch):
    class Speech:
        @staticmethod
        def create(**kw):
            return type("R", (), {"content": kw["input"].encode()})
    monkeypatch.setattr(pipeline, "get_client", lambda: type("C", (), {"audio": type("A", (), {"speech": Speech})}))
    out = tmp_path / "x.mp3"
    n = pipeline.synthesize_audio([("a", "nova", "hi"), ("b", "onyx", "yo")], out)
    assert out.read_bytes() == b"hiyo" and n == 4


def test_transcribe_returns_text_and_tolerates_disabled_tracking(tmp_path, monkeypatch):
    usage = type("U", (), {"input_tokens": 5, "output_tokens": 2, "total_tokens": 7})
    class T:
        @staticmethod
        def create(**kw):
            return type("R", (), {"text": "hello", "usage": usage})
    monkeypatch.setattr(pipeline, "get_client", lambda: type("C", (), {"audio": type("A", (), {"transcriptions": T})}))
    f = tmp_path / "a.mp3"; f.write_bytes(b"x")
    assert pipeline.transcribe(f) == "hello"
