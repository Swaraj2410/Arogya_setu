"""Render-readiness behaviour: retrieval embeddings and cache, retry backoff, concurrency cap, outcome categories,
and limits/thresholds that come from settings instead of constants."""
import asyncio
import io
from types import SimpleNamespace

import pytest
from fastapi import HTTPException, UploadFile
from pydantic import BaseModel, ValidationError
from starlette.datastructures import Headers

from app.core.config import Settings, get_settings
from app.schemas.ml import AppointmentFeatures, NoShowRequest
from app.services import gemini_client, no_show_service
from app.services.embedding_service import EmbeddingService
from app.services.ocr_service import OcrService
from app.services.voice_transcription_service import VoiceTranscriptionService


def settings(**overrides):
    return Settings(_env_file=None, GEMINI_API_KEY="synthetic", **overrides)


# ---------- retrieval embeddings and cache ----------

class CountingModels:
    def __init__(self, fail_tasks=()):
        self.calls = []
        self.fail_tasks = set(fail_tasks)

    def embed_content(self, model, contents, config):
        self.calls.append((list(contents), dict(config)))
        if config.get("task_type") in self.fail_tasks:
            raise RuntimeError("provider down")
        dims = config["output_dimensionality"]
        return SimpleNamespace(embeddings=[SimpleNamespace(values=[float(len(t) % 7 + 1)] + [0.5] * (dims - 1))
                                           for t in contents])


def gemini_service(models, **overrides):
    service = EmbeddingService(settings(RAG_EMBEDDING_ENGINE="gemini", **overrides))
    service._gemini_client = SimpleNamespace(models=models)
    return service


def test_retrieval_uses_document_and_query_task_types():
    models = CountingModels()
    docs, query = gemini_service(models).embed_for_retrieval(["fever record", "rx record"], "what medicine?")
    assert docs.shape == (2, 768) and query.shape == (1, 768)
    assert [call[1]["task_type"] for call in models.calls] == ["RETRIEVAL_DOCUMENT", "RETRIEVAL_QUERY"]


def test_query_failure_falls_back_on_both_sides():
    models = CountingModels(fail_tasks={"RETRIEVAL_QUERY"})
    docs, query = gemini_service(models).embed_for_retrieval(["fever record", "rx record"], "what medicine?")
    # Both sides are hashing vectors (384), never 768-d documents with a 384-d query.
    assert docs.shape == (2, 384) and query.shape == (1, 384)


def test_dimensions_and_batch_come_from_settings():
    models = CountingModels()
    service = gemini_service(models, RAG_GEMINI_EMBEDDING_DIMENSIONS=256, RAG_GEMINI_EMBEDDING_BATCH=2,
                             RAG_EMBEDDING_CACHE_SIZE=0)
    docs, _ = service.embed_for_retrieval(["a", "bb", "ccc", "dddd", "eeeee"], "q")
    assert docs.shape == (5, 256)
    document_calls = [call for call in models.calls if call[1]["task_type"] == "RETRIEVAL_DOCUMENT"]
    assert [len(call[0]) for call in document_calls] == [2, 2, 1]


def test_cache_embeds_documents_once_across_questions():
    models = CountingModels()
    service = gemini_service(models)
    service.embed_for_retrieval(["record one", "record two"], "first question")
    service.embed_for_retrieval(["record one", "record two"], "second question")
    document_calls = [call for call in models.calls if call[1]["task_type"] == "RETRIEVAL_DOCUMENT"]
    assert len(document_calls) == 1
    assert len([call for call in models.calls if call[1]["task_type"] == "RETRIEVAL_QUERY"]) == 2


def test_cache_disabled_with_zero_and_fallback_vectors_never_cached():
    models = CountingModels(fail_tasks={"RETRIEVAL_DOCUMENT"})
    service = gemini_service(models)
    service.embed_for_retrieval(["record one"], "q")
    assert len(service.cache) == 0  # failed call: nothing cached
    off = gemini_service(CountingModels(), RAG_EMBEDDING_CACHE_SIZE=0)
    off.embed_for_retrieval(["record one"], "q")
    assert len(off.cache) == 0


def test_wrong_dimension_count_is_rejected_and_falls_back():
    class ShortModels(CountingModels):
        def embed_content(self, model, contents, config):
            return SimpleNamespace(embeddings=[SimpleNamespace(values=[1.0, 2.0]) for _ in contents])

    docs, query = gemini_service(ShortModels()).embed_for_retrieval(["record"], "q")
    assert docs.shape[1] == 384 and query.shape[1] == 384


# ---------- retry backoff, concurrency, categories ----------

class Answer(BaseModel):
    ok: bool


class FakeStatusError(Exception):
    def __init__(self, status_code, message, retry_after=None):
        super().__init__(message)
        self.status_code = status_code
        self.response = SimpleNamespace(headers={"retry-after": str(retry_after)} if retry_after is not None else {})


def client_with(*outcomes):
    calls = []

    async def create(**kwargs):
        calls.append(kwargs)
        outcome = outcomes[len(calls) - 1]
        if outcome == "slow":
            await asyncio.sleep(5)
        if isinstance(outcome, Exception):
            raise outcome
        return SimpleNamespace(output_text=outcome)

    return SimpleNamespace(aio=SimpleNamespace(interactions=SimpleNamespace(create=create))), calls


def run_generate(client, cfg, timeout=0.05):
    return asyncio.run(gemini_client.generate_json(client, model="m", system="s", input="i", schema={},
                                                   model_cls=Answer, timeout=timeout, label="t", settings=cfg))


def test_rate_limit_waits_for_retry_after_capped(monkeypatch):
    slept = []

    async def fake_sleep(seconds):
        slept.append(seconds)

    monkeypatch.setattr(gemini_client.asyncio, "sleep", fake_sleep)
    client, calls = client_with(FakeStatusError(429, "RESOURCE_EXHAUSTED", retry_after=30), '{"ok": true}')
    cfg = settings(GEMINI_RETRIES=1, GEMINI_RETRY_BACKOFF_MAX_SECONDS=4)
    assert run_generate(client, cfg).ok
    assert slept == [4] and len(calls) == 2


def test_rate_limit_without_hint_uses_configured_backoff(monkeypatch):
    slept = []

    async def fake_sleep(seconds):
        slept.append(seconds)

    monkeypatch.setattr(gemini_client.asyncio, "sleep", fake_sleep)
    client, _ = client_with(FakeStatusError(429, "quota"), '{"ok": true}')
    assert run_generate(client, settings(GEMINI_RETRIES=1, GEMINI_RETRY_BACKOFF_SECONDS=1.5)).ok
    assert slept == [1.5]


def test_retry_count_comes_from_the_service_settings():
    client, calls = client_with("slow", "slow", "slow", '{"ok": true}')
    assert run_generate(client, settings(GEMINI_RETRIES=3)).ok
    assert len(calls) == 4


def test_concurrency_cap_returns_busy_when_no_slot_frees_in_time():
    async def scenario():
        client, calls = client_with("slow", '{"ok": true}')
        cfg = settings(GEMINI_MAX_CONCURRENCY=1, GEMINI_RETRIES=0)
        # The first call keeps the only slot for the whole test: its timeout is far longer than the test and it is
        # cancelled at the end. (A short timeout let it free the slot early on a slow CI runner.)
        first = asyncio.create_task(gemini_client.generate_json(
            client, model="m", system="s", input="i", schema={}, model_cls=Answer, timeout=30, label="a",
            settings=cfg))
        # Wait until the first call holds the slot (its request has started) instead of guessing with a sleep.
        while not calls:
            await asyncio.sleep(0)
        with pytest.raises(gemini_client.GeminiUnavailable) as failure:
            await gemini_client.generate_json(client, model="m", system="s", input="i", schema={},
                                              model_cls=Answer, timeout=0.05, label="b", settings=cfg)
        first.cancel()
        return failure.value.category

    assert asyncio.run(scenario()) == gemini_client.BUSY


@pytest.mark.parametrize("error, expected", [
    (FakeStatusError(400, "User location is not supported for the API use."), "location_blocked"),
    (FakeStatusError(400, "API key not valid. Please pass a valid API key."), "invalid_key"),
    (FakeStatusError(404, "Model 'x' not found"), "model_not_found"),
    (FakeStatusError(429, "RESOURCE_EXHAUSTED"), "rate_limited"),
    (FakeStatusError(503, "overloaded"), "server_error"),
    (asyncio.TimeoutError(), "timeout"),
    (FakeStatusError(400, "something else"), "other"),
])
def test_provider_errors_map_to_categories(error, expected):
    assert gemini_client.classify(error) == expected


def test_location_block_is_not_retried():
    client, calls = client_with(FakeStatusError(400, "User location is not supported"), '{"ok": true}')
    with pytest.raises(gemini_client.GeminiUnavailable) as failure:
        run_generate(client, settings(GEMINI_RETRIES=2))
    assert failure.value.category == "location_blocked" and len(calls) == 1


# ---------- limits and thresholds from settings ----------

def upload(size, content_type):
    return UploadFile(file=io.BytesIO(b"x" * size), filename="f", headers=Headers({"content-type": content_type}))


def test_voice_size_limit_from_settings():
    service = VoiceTranscriptionService(settings(VOICE_ENGINE="gemini", VOICE_MAX_AUDIO_BYTES=2048))
    with pytest.raises(HTTPException) as error:
        asyncio.run(service.transcribe(upload(4096, "audio/wav"), "en"))
    assert error.value.status_code == 413 and "2 KB" in error.value.detail


def test_ocr_size_limit_from_settings():
    service = OcrService(settings(OCR_MAX_IMAGE_BYTES=2 * 1024 * 1024))
    with pytest.raises(HTTPException) as error:
        asyncio.run(service.read_image(upload(3 * 1024 * 1024, "image/png")))
    assert error.value.status_code == 413 and "2 MB" in error.value.detail


def test_rag_document_limits_from_settings(monkeypatch):
    from app.schemas.rag import RagQueryRequest

    monkeypatch.setenv("RAG_MAX_DOCUMENTS", "2")
    monkeypatch.setenv("RAG_MAX_DOCUMENT_CHARS", "300")
    get_settings.cache_clear()
    try:
        document = {"id": "d", "type": "MEDICAL_RECORD", "text": "Diagnosis: fever", "metadata": {}}
        with pytest.raises(ValidationError):
            RagQueryRequest(patientId=1, question="abc", documents=[document] * 3)
        with pytest.raises(ValidationError):
            RagQueryRequest(patientId=1, question="abc", documents=[dict(document, text="a" * 301)])
        assert len(RagQueryRequest(patientId=1, question="abc", documents=[document] * 2).documents) == 2
    finally:
        get_settings.cache_clear()


def row(**values):
    base = {"leadDays": 3, "weekday": 2, "priorNoShowRate": 0.0, "priorCancelRate": 0.0, "firstVisit": False}
    base.update(values)
    return base


def test_no_show_thresholds_and_weights_from_settings():
    request = NoShowRequest(history=[], upcoming=[dict(row(priorNoShowRate=1.0), id=7)])
    default = no_show_service.score(request, settings())
    assert default.scores[0].risk == 0.6 and default.scores[0].level == "HIGH"
    strict = no_show_service.score(request, settings(NO_SHOW_HIGH_THRESHOLD=0.8, NO_SHOW_MEDIUM_THRESHOLD=0.5,
                                                     NO_SHOW_PRIOR_NO_SHOW_WEIGHT=0.3))
    assert strict.scores[0].risk == 0.4 and strict.scores[0].level == "LOW"


def test_no_show_threshold_order_is_validated():
    with pytest.raises(ValidationError):
        settings(NO_SHOW_HIGH_THRESHOLD=0.3, NO_SHOW_MEDIUM_THRESHOLD=0.5)


def test_missing_key_lists_affected_features():
    cfg = Settings(_env_file=None, RAG_EMBEDDING_ENGINE="gemini", VOICE_ENGINE="gemini")
    assert "voice transcription" in cfg.missing_key_features()
    assert settings().missing_key_features() == []
