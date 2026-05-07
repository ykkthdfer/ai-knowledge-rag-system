from typing import List
import numpy as np


class EmbeddingService:
    def __init__(self, model_name: str = "bge-small-zh"):
        self.model_name = model_name
        self._model = None
        self._failed = False

    def _load_model(self):
        if self._model is not None:
            return
        if self._failed:
            raise RuntimeError("Embedding模型加载失败，跳过向量化")

        import os
        os.environ.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
        os.environ.setdefault("HF_HUB_DOWNLOAD_TIMEOUT", "15")

        try:
            from sentence_transformers import SentenceTransformer
            self._model = SentenceTransformer(self.model_name)
        except ImportError:
            self._failed = True
            raise RuntimeError("请安装 sentence-transformers: pip install sentence-transformers")
        except Exception as e:
            self._failed = True
            raise RuntimeError(f"Embedding模型加载失败: {e}")

    def encode(self, texts: List[str]) -> List[List[float]]:
        self._load_model()
        embeddings = self._model.encode(texts, normalize_embeddings=True)
        return embeddings.tolist()

    def encode_single(self, text: str) -> List[float]:
        return self.encode([text])[0]


_embedding_service = None


def get_embedding_service(model_name: str = "bge-small-zh") -> EmbeddingService:
    global _embedding_service
    if _embedding_service is None or _embedding_service.model_name != model_name:
        _embedding_service = EmbeddingService(model_name)
    return _embedding_service
