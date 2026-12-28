import logging

from nara.utils import config as cfg

logger = logging.getLogger(__name__)


def _build_model(backend: str):
    from strands.models import Model

    if backend == "ollama":
        from strands.models.ollama import OllamaModel

        return OllamaModel(host=cfg.OLLAMA_HOST, model_id=cfg.OLLAMA_MODEL, max_tokens=4096)
    if backend == "claude":
        from strands.models.anthropic import AnthropicModel

        return AnthropicModel(
            client_args={"api_key": cfg.ANTHROPIC_API_KEY}, model_id="claude-opus-4-5", max_tokens=4096
        )
    if backend == "featherless":
        from strands.models.openai import OpenAIModel

        return OpenAIModel(
            client_args={"api_key": cfg.FEATHERLESS_API_KEY, "base_url": "https://api.featherless.ai/v1"},
            model_id=cfg.FEATHERLESS_MODEL,
            params={"max_tokens": 1024},
        )
    raise ValueError(backend)
    return None  # pragma: no cover


class LLMClient:
    def __init__(self):
        cfg.validate()
        self.backend = cfg.LLM_BACKEND
        self._model = _build_model(self.backend)

    def chat(self, messages: list[dict], system: str = "", *, ollama_json: bool = False) -> str:
        from strands import Agent

        try:
            if self.backend == "featherless":
                messages = _trimmed_for_featherless(messages)
            agent = Agent(model=self._model, system_prompt=system or None, callback_handler=None)
            if self.backend == "ollama" and ollama_json:
                self._model.update_config(format="json")
            for i, msg in enumerate(messages[:-1]):
                agent.messages.append({"role": msg["role"], "content": [{"text": msg["content"]}]})
            result = agent(messages[-1]["content"]) if messages else agent("")
            return str(result)
        except Exception as exc:
            msg = f"[LLMClient/{self.backend}] API call failed: {exc}"
            logger.error(msg)
            raise RuntimeError(msg) from exc


def _trimmed_for_featherless(messages: list[dict]) -> list[dict]:
    MODEL_CTX = 4096
    MAX_OUTPUT = 1024
    INPUT_BUDGET_CHARS = (MODEL_CTX - MAX_OUTPUT) * 3

    out = [dict(m) for m in messages]
    total_chars = sum(len(m.get("content", "")) for m in out)
    while total_chars > INPUT_BUDGET_CHARS:
        trimmed = False
        for m in reversed(out):
            if m["role"] == "user" and len(m["content"]) > 300:
                m["content"] = m["content"][: len(m["content"]) // 2] + "\n[truncated]"
                trimmed = True
                break
        if not trimmed:
            break
        total_chars = sum(len(m.get("content", "")) for m in out)
    return out
