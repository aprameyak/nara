from unittest.mock import patch

import pytest

from nara.utils import config as cfg
from nara.utils.llm_client import LLMClient, _trimmed_for_featherless


def test_trim_shrinks_long_user_messages():
    long = "x" * 20000
    out = _trimmed_for_featherless([{"role": "user", "content": long}])
    assert len(out[0]["content"]) < len(long)
    assert out[0]["content"].endswith("[truncated]")


def test_unknown_backend_raises_runtime_error(monkeypatch):
    monkeypatch.setattr(cfg, "LLM_BACKEND", "ollama")
    monkeypatch.setattr(cfg, "OLLAMA_HOST", "http://localhost:1")
    client = LLMClient()
    with pytest.raises(RuntimeError, match="LLMClient/ollama"):
        client.chat([{"role": "user", "content": "hi"}])
