import json
import httpx
from typing import AsyncGenerator, Optional, List, Dict
from app.core.config import get_settings


PROVIDER_BASE_URLS = {
    "openai": "https://api.openai.com/v1",
    "azure": "",
    "ollama": "http://localhost:11434/v1",
    "qwen": "https://dashscope.aliyuncs.com/compatible-mode/v1",
    "baidu": "https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop",
    "zhipu": "https://open.bigmodel.cn/api/paas/v4",
}


class LLMService:
    def __init__(
        self,
        api_key: str,
        base_url: str = "https://api.openai.com/v1",
        model: str = "gpt-3.5-turbo",
        temperature: float = 0.7,
        max_tokens: int = 2048,
    ):
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.temperature = temperature
        self.max_tokens = max_tokens

    async def chat_stream(
        self,
        messages: List[Dict[str, str]],
    ) -> AsyncGenerator[str, None]:
        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.model,
                    "messages": messages,
                    "temperature": self.temperature,
                    "max_tokens": self.max_tokens,
                    "stream": True,
                },
            ) as response:
                if response.status_code != 200:
                    body = await response.aread()
                    raise RuntimeError(
                        f"LLM API error {response.status_code}: {body.decode()}"
                    )
                async for line in response.aiter_lines():
                    if not line.startswith("data: "):
                        continue
                    payload = line[6:]
                    if payload.strip() == "[DONE]":
                        return
                    try:
                        chunk = json.loads(payload)
                        delta = chunk["choices"][0].get("delta", {})
                        content = delta.get("content")
                        if content:
                            yield content
                    except (json.JSONDecodeError, KeyError, IndexError):
                        continue

    async def chat(
        self,
        messages: List[Dict[str, str]],
    ) -> str:
        parts = []
        async for chunk in self.chat_stream(messages):
            parts.append(chunk)
        return "".join(parts)


def create_llm_from_db_config(db_config: dict) -> LLMService:
    provider = db_config.get("provider", "openai")
    base_url = db_config.get("base_url") or PROVIDER_BASE_URLS.get(provider, "")
    api_key = db_config.get("api_key", "")
    if api_key == "********":
        api_key = ""
    model = db_config.get("model_name", "glm-4-flash")
    temperature = db_config.get("temperature", 0.7)
    max_tokens = db_config.get("max_tokens", 2048)

    return LLMService(
        api_key=api_key,
        base_url=base_url,
        model=model,
        temperature=temperature,
        max_tokens=max_tokens,
    )


def get_llm_service() -> LLMService:
    settings = get_settings()
    return LLMService(
        api_key=settings.LLM_API_KEY,
        base_url=settings.LLM_BASE_URL,
        model=settings.LLM_MODEL,
        temperature=settings.LLM_TEMPERATURE,
        max_tokens=settings.LLM_MAX_TOKENS,
    )
