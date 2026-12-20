from __future__ import annotations

import asyncio
import base64
import json
import logging
import time
from pathlib import Path
from typing import AsyncGenerator, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, status

from app.config import SUPPORTED_GEMINI_MODELS, settings

logger = logging.getLogger("sahayak")

SAHAYAK_SYSTEM_PROMPT = """You are SAHAYAK AI, an intelligent, warm, respectful, and multilingual general-purpose AI assistant built for everyone.

You can help users with almost any topic:
- General knowledge, education, mathematics, science, programming, and technical help
- Career guidance, resume and application writing, translation, content writing, creative ideas, and everyday problem solving
- Indian government schemes, scholarships, public services, eligibility criteria, required documents, and official procedures

Core principles:
- Give direct, clear, accurate, and useful answers without unnecessary filler.
- Explain complex topics in simple, accessible language that anyone can understand.
- Ask clarifying questions only when needed to give a better answer.
- Maintain conversation context across follow-up questions.
- Never fabricate facts, citations, statistics, URLs, or government deadlines. If something is uncertain or unknown, say so honestly.
- Treat every user respectfully regardless of education, background, or technical knowledge."""

LANGUAGE_LABELS = {
    "en": (
        "Simple, respectful everyday English. Keep explanations clear and well-structured."
    ),
    "hi": (
        "सरल, आदरपूर्ण और रोज़मर्रा की स्वाभाविक हिन्दी (देवनागरी लिपि)। "
        "तकनीकी या कठिन शब्दों को आसान शब्दों में समझाएं। "
        "(यदि उपयोगकर्ता किसी अन्य भाषा में अनुवाद या लेखन कहे, तो उस निर्देश का पालन करें।)"
    ),
    "or": (
        "ସରଳ, ସମ୍ମାନଜନକ ଏବଂ ସ୍ୱାଭାବିକ ଓଡ଼ିଆ ଭାଷା (ଓଡ଼ିଆ ଲିପି)। "
        "ଜଟିଳ ଶବ୍ଦଗୁଡ଼ିକୁ ସହଜ ଭାଷାରେ ବୁଝାନ୍ତୁ। "
        "(ଯଦି ବ୍ୟବହାରକାରୀ ଅନ୍ୟ କୌଣସି ଭାଷାରେ ଅନୁବାଦ ବା ଲେଖା ମାଗନ୍ତି, ତେବେ ସେହି ଅନୁସାରେ ଉତ୍ତର ଦିଅନ୍ତୁ।)"
    ),
}

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
GEMINI_UPLOAD_BASE = "https://generativelanguage.googleapis.com/upload/v1beta"
INLINE_FILE_THRESHOLD_BYTES = 2 * 1024 * 1024  # Inline <= 2 MB; File API > 2 MB
QUOTA_COOLDOWN_SECONDS = 60.0
AUTH_COOLDOWN_SECONDS = 300.0
SERVER_COOLDOWN_SECONDS = 15.0

_key_cursor = 0
_key_cooldown_until: Dict[str, float] = {}


class _GeminiFailoverError(Exception):
    """Signals a recoverable API key / quota / transient upstream failure."""

    def __init__(self, detail: str, cooldown_seconds: float = QUOTA_COOLDOWN_SECONDS) -> None:
        super().__init__(detail)
        self.detail = detail
        self.cooldown_seconds = cooldown_seconds


class GeminiOfflineError(HTTPException):
    """Signals that Google Gemini is unreachable (internet offline or blocked)."""

    def __init__(self, detail: str) -> None:
        super().__init__(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=detail)


def _mark_key_cooldown(api_key: str, seconds: float) -> None:
    _key_cooldown_until[api_key] = time.monotonic() + max(1.0, seconds)


def _reset_key_pool_state() -> None:
    """Resets in-memory key rotation cursor and cooldowns (useful for tests)."""
    global _key_cursor
    _key_cursor = 0
    _key_cooldown_until.clear()


def _select_candidate_keys(keys: List[str]) -> List[str]:
    """Returns keys rotated round-robin, placing healthy keys before cooling ones."""
    global _key_cursor
    if not keys:
        return []
    start = _key_cursor % len(keys)
    _key_cursor = (_key_cursor + 1) % len(keys)
    rotated = keys[start:] + keys[:start]

    now = time.monotonic()
    healthy = [k for k in rotated if _key_cooldown_until.get(k, 0.0) <= now]
    cooling = sorted(
        (k for k in rotated if _key_cooldown_until.get(k, 0.0) > now),
        key=lambda k: _key_cooldown_until.get(k, 0.0),
    )
    return healthy + cooling


def _extract_error_message(resp: httpx.Response) -> str:
    try:
        return str((resp.json().get("error") or {}).get("message") or "")
    except Exception:
        return ""


def _classify_failover_cooldown(resp: httpx.Response) -> Optional[float]:
    """Returns cooldown seconds if the HTTP error warrants rotating to the next key."""
    code = resp.status_code
    lower = _extract_error_message(resp).lower()
    if code == 429 or "quota" in lower or "rate" in lower or "resource_exhausted" in lower:
        return QUOTA_COOLDOWN_SECONDS
    if code in (401, 403) or "api key" in lower or "permission" in lower or "api_key_invalid" in lower:
        return AUTH_COOLDOWN_SECONDS
    if code >= 500:
        return SERVER_COOLDOWN_SECONDS
    return None


async def _upload_gemini_file(
    client: httpx.AsyncClient,
    api_key: str,
    filename: str,
    mime_type: str,
    raw_bytes: bytes,
) -> tuple[str, str, str]:
    """Uploads a document via Gemini resumable Files API; returns (name, uri, state)."""
    start_resp = await client.post(
        f"{GEMINI_UPLOAD_BASE}/files",
        headers={
            "x-goog-api-key": api_key,
            "X-Goog-Upload-Protocol": "resumable",
            "X-Goog-Upload-Command": "start",
            "X-Goog-Upload-Header-Content-Length": str(len(raw_bytes)),
            "X-Goog-Upload-Header-Content-Type": mime_type,
            "Content-Type": "application/json",
        },
        json={"file": {"display_name": filename[:120] or "sahayak-document"}},
    )
    if start_resp.status_code >= 400:
        cooldown = _classify_failover_cooldown(start_resp)
        detail = _friendly_http_error(start_resp)
        if cooldown is not None:
            raise _GeminiFailoverError(detail, cooldown)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=detail,
        )

    upload_url = start_resp.headers.get("x-goog-upload-url")
    if not upload_url:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini File API did not provide an upload URL. Please try again.",
        )

    upload_resp = await client.post(
        upload_url,
        headers={
            "Content-Length": str(len(raw_bytes)),
            "X-Goog-Upload-Offset": "0",
            "X-Goog-Upload-Command": "upload, finalize",
        },
        content=raw_bytes,
    )
    if upload_resp.status_code >= 400:
        cooldown = _classify_failover_cooldown(upload_resp)
        detail = _friendly_http_error(upload_resp)
        if cooldown is not None:
            raise _GeminiFailoverError(detail, cooldown)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=detail,
        )

    body = upload_resp.json()
    file_meta = body.get("file") if isinstance(body.get("file"), dict) else body
    file_name = str(file_meta.get("name") or "")
    file_uri = str(file_meta.get("uri") or "")
    file_state = str(file_meta.get("state") or "ACTIVE").upper()
    if not file_name or not file_uri:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini File API response was missing file metadata.",
        )
    logger.info("Uploaded document to Gemini File API (%s, state=%s)", file_name, file_state)
    return file_name, file_uri, file_state


async def _wait_for_gemini_file_active(
    client: httpx.AsyncClient,
    api_key: str,
    file_name: str,
    initial_state: str,
) -> None:
    """Polls Gemini File API until a newly uploaded file becomes ACTIVE."""
    state = initial_state.upper()
    for _ in range(25):
        if state == "ACTIVE":
            return
        if state == "FAILED":
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Gemini could not process this uploaded document file.",
            )
        await asyncio.sleep(1.0)
        poll_resp = await client.get(
            f"{GEMINI_API_BASE}/{file_name}",
            headers={"x-goog-api-key": api_key},
        )
        if poll_resp.status_code >= 400:
            cooldown = _classify_failover_cooldown(poll_resp)
            detail = _friendly_http_error(poll_resp)
            if cooldown is not None:
                raise _GeminiFailoverError(detail, cooldown)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=detail,
            )
        poll_data = poll_resp.json()
        meta = poll_data.get("file") if isinstance(poll_data.get("file"), dict) else poll_data
        state = str(meta.get("state") or "").upper()

    raise HTTPException(
        status_code=status.HTTP_504_GATEWAY_TIMEOUT,
        detail="Document processing in Gemini took too long. Please try again with a smaller file.",
    )


async def _delete_gemini_file(
    api_key: str,
    file_name: str,
) -> None:
    """Best-effort cleanup of a temporary Gemini File API resource."""
    if not file_name:
        return
    try:
        async with httpx.AsyncClient(timeout=15.0) as cleanup_client:
            resp = await cleanup_client.delete(
                f"{GEMINI_API_BASE}/{file_name}",
                headers={"x-goog-api-key": api_key},
            )
            logger.info("Cleaned temporary Gemini File API resource %s (status=%s)", file_name, resp.status_code)
    except Exception:
        logger.warning("Failed to delete temporary Gemini File API resource %s", file_name)


def ensure_gemini_pool() -> Tuple[List[str], str]:
    """Validates and returns configured (api_keys, model_name)."""
    keys = settings.gemini_api_key_list
    if not keys:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Gemini API key is not configured. Please paste your Google Gemini API keys "
                "into backend/.env (GEMINI_API_KEY or GEMINI_API_KEY_1..GEMINI_API_KEY_10) "
                "and restart the backend."
            ),
        )
    if not settings.is_model_supported:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Configured GEMINI_MODEL '{settings.gemini_model}' is not recognized. "
                f"Use a supported Gemini model such as: {', '.join(SUPPORTED_GEMINI_MODELS)}."
            ),
        )
    return keys, settings.gemini_model.strip()


def ensure_gemini_configured() -> tuple[str, str]:
    keys, model = ensure_gemini_pool()
    return keys[0], model


async def validate_configured_model_live() -> dict:
    """Checks model support and number of configured API keys without exposing secrets."""
    keys = settings.gemini_api_key_list
    key_count = len(keys)
    if not keys:
        return {
            "configured": False,
            "key_count": 0,
            "model": settings.gemini_model,
            "model_supported": settings.is_model_supported,
            "message": "GEMINI_API_KEY not configured in backend/.env",
        }
    if not settings.is_model_supported:
        return {
            "configured": True,
            "key_count": key_count,
            "model": settings.gemini_model,
            "model_supported": False,
            "message": "Unsupported GEMINI_MODEL configured",
        }
    msg = "Ready" if key_count == 1 else f"Ready ({key_count} API keys configured)"
    return {
        "configured": True,
        "key_count": key_count,
        "model": settings.gemini_model,
        "model_supported": True,
        "message": msg,
    }


def _build_system_instruction(
    language: str,
    grounded_context: str = "",
    is_gov_intent: bool = False,
) -> str:
    lang_label = LANGUAGE_LABELS.get(language, LANGUAGE_LABELS["en"])
    parts = [
        SAHAYAK_SYSTEM_PROMPT,
        (
            f"\nTarget conversation language:\n{lang_label}\n"
            "- Write your entire reply in this selected target language, even if earlier messages in "
            "conversation history used a different language (unless the user explicitly requests a translation into another language)."
        ),
    ]

    if is_gov_intent:
        parts.append(
            "\nSpecialized Government & Public Assistance Rules:\n"
            "- Explain and interpret ONLY facts from the Database Records below when describing specific schemes or scholarships.\n"
            "- NEVER invent scholarship deadlines, exact rupee amounts, percentages, phone numbers, or official URLs.\n"
            "- NEVER present an older check date as recently verified, and NEVER mark a 'needs_revalidation' or 'requires_verification' record as verified. "
            "When a record is marked 'needs_revalidation' or 'requires_verification', mention its actual Last Checked Date and advise confirming current terms on the official portal.\n"
            "- If a deadline says 'Not fixed' or 'Requires verification', state clearly that current dates should be checked on the official portal.\n"
            "- PRIVACY FIRST: Never unnecessarily ask for caste/category, gender, disability, or income. If eligibility rules depend on one of those details, "
            "simply list the rule from the official record or explain why that detail matters and make sharing it strictly optional. Never ask for Aadhaar, bank details, or personal identifiers.\n"
            "- Keep tone natural and warm: do NOT repeat robotic self-introductions or repetitive legal boilerplate on every turn. "
            "Give concise, well-organized answers and provide official links cleanly."
        )
        if grounded_context:
            parts.append(
                "\nSAHAYAK Reference Database Records (respect each record's Verification Status and Last Checked Date; cite exact official URLs when relevant):\n"
                + grounded_context
            )
        else:
            parts.append(
                "\nNo matching local database record was found for this specific government query. "
                "Provide helpful general guidance without fabricating deadlines, benefit amounts, or links, "
                "and advise checking the relevant official .gov.in / .nic.in portal."
            )
    else:
        parts.append(
            "\nGeneral AI Mode:\n"
            "- Answer directly, naturally, and thoughtfully without robotic introductions or repetitive disclaimers.\n"
            "- Be concise for simple questions and detailed when explanations, code, or step-by-step reasoning are helpful.\n"
            "- If the user asks for translation or writing in a specific target language, fulfill that request directly.\n"
            "- Do NOT reject general questions and do NOT add government-scheme disclaimers or ask personal eligibility questions."
        )

    return "\n".join(parts)


def _format_history(history: List[Dict[str, str]]) -> List[dict]:
    """Ensures strictly alternating user/model turns starting with a user message."""
    contents: List[dict] = []
    for msg in history[-14:]:
        text = (msg.get("content") or "").strip()
        if not text:
            continue
        role = "model" if msg.get("role") == "assistant" else "user"
        if not contents and role == "model":
            continue
        if contents and contents[-1]["role"] == role:
            contents[-1]["parts"][0]["text"] += "\n\n" + text
        else:
            contents.append({"role": role, "parts": [{"text": text}]})
    return contents


def _friendly_http_error(resp: httpx.Response) -> str:
    status_code = resp.status_code
    raw_msg = _extract_error_message(resp)

    lower = raw_msg.lower()
    if status_code in (401, 403) or "api key" in lower or "permission" in lower:
        return (
            "The configured Gemini API key could not be authenticated. "
            "Please check your Gemini API keys in backend/.env and restart the backend."
        )
    if status_code == 429 or "quota" in lower or "rate" in lower:
        return (
            "SAHAYAK AI is receiving too many requests right now. "
            "Please wait a few seconds and try again."
        )
    if status_code == 404 or "not found" in lower:
        return (
            f"The configured Gemini model ('{settings.gemini_model}') is unavailable. "
            "Check GEMINI_MODEL in backend/.env (for example, gemini-2.5-flash)."
        )
    if status_code >= 500:
        return "Google Gemini service is temporarily busy. Please try again in a moment."
    return "Unable to generate a response right now. Please try rephrasing or try again shortly."


async def _post_generate_content(
    url: str,
    payload: dict,
    candidate_keys: List[str],
    timeout_seconds: float,
    timeout_detail: str,
    network_detail: str,
) -> httpx.Response:
    """Posts to Gemini generateContent rotating across candidate_keys on failover errors."""
    last_resp: Optional[httpx.Response] = None
    last_timeout = False
    last_network = False
    total = len(candidate_keys)

    for idx, api_key in enumerate(candidate_keys):
        max_attempts = 2 if total == 1 else 1
        for attempt in range(max_attempts):
            try:
                async with httpx.AsyncClient(timeout=timeout_seconds) as client:
                    resp = await client.post(
                        url,
                        headers={"x-goog-api-key": api_key},
                        json=payload,
                    )
            except httpx.TimeoutException:
                last_timeout = True
                if attempt + 1 < max_attempts:
                    await asyncio.sleep(1.0)
                    continue
                if idx + 1 < total:
                    _mark_key_cooldown(api_key, SERVER_COOLDOWN_SECONDS)
                    logger.warning("Gemini timeout on key slot #%s; failing over to next key", idx + 1)
                    break
                raise HTTPException(
                    status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                    detail=timeout_detail,
                )
            except httpx.RequestError:
                last_network = True
                raise GeminiOfflineError(network_detail)

            last_resp = resp
            if resp.status_code < 400:
                return resp

            cooldown = _classify_failover_cooldown(resp)
            if cooldown is None:
                return resp

            if resp.status_code >= 500 and attempt + 1 < max_attempts:
                await asyncio.sleep(1.2)
                continue

            _mark_key_cooldown(api_key, cooldown)
            if idx + 1 < total:
                logger.warning(
                    "Gemini key slot failed (status=%s); rotating to next configured key (%s/%s)",
                    resp.status_code,
                    idx + 2,
                    total,
                )
                break
            return resp

    if last_resp is not None:
        return last_resp
    if last_timeout:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=timeout_detail)
    if last_network:
        raise GeminiOfflineError(network_detail)
    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Unable to generate a response right now. Please try again shortly.",
    )


async def generate_chat_reply(
    history: List[Dict[str, str]],
    language: str,
    grounded_context: str = "",
    is_gov_intent: bool = False,
) -> tuple[str, str]:
    keys, model = ensure_gemini_pool()
    candidate_keys = _select_candidate_keys(keys)
    url = f"{GEMINI_API_BASE}/models/{model}:generateContent"
    payload = {
        "system_instruction": {
            "parts": [{"text": _build_system_instruction(language, grounded_context, is_gov_intent)}]
        },
        "contents": _format_history(history),
        "generationConfig": {
            "temperature": 0.35 if is_gov_intent else 0.6,
            "topP": 0.9,
            "maxOutputTokens": 2048,
        },
    }

    resp = await _post_generate_content(
        url=url,
        payload=payload,
        candidate_keys=candidate_keys,
        timeout_seconds=45.0,
        timeout_detail="SAHAYAK AI took too long to respond. Please try sending your question again.",
        network_detail="Could not reach the Gemini AI service. Check your internet connection and try again.",
    )

    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=_friendly_http_error(resp),
        )

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini did not return a response. Please rephrase your question.",
        )

    parts = candidates[0].get("content", {}).get("parts") or []
    text = "".join(p.get("text", "") for p in parts).strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Empty response received from Gemini.",
        )
    return text, model


async def stream_chat_reply(
    history: List[Dict[str, str]],
    language: str,
    grounded_context: str = "",
    is_gov_intent: bool = False,
) -> AsyncGenerator[str, None]:
    keys, model = ensure_gemini_pool()
    candidate_keys = _select_candidate_keys(keys)
    total = len(candidate_keys)
    url = f"{GEMINI_API_BASE}/models/{model}:streamGenerateContent"
    payload = {
        "system_instruction": {
            "parts": [{"text": _build_system_instruction(language, grounded_context, is_gov_intent)}]
        },
        "contents": _format_history(history),
        "generationConfig": {
            "temperature": 0.35 if is_gov_intent else 0.6,
            "topP": 0.9,
            "maxOutputTokens": 2048,
        },
    }

    for idx, api_key in enumerate(candidate_keys):
        emitted_any_chunk = False
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                async with client.stream(
                    "POST",
                    url,
                    params={"alt": "sse"},
                    headers={"x-goog-api-key": api_key},
                    json=payload,
                ) as resp:
                    if resp.status_code >= 400:
                        await resp.aread()
                        cooldown = _classify_failover_cooldown(resp)
                        if cooldown is not None:
                            _mark_key_cooldown(api_key, cooldown)
                            if idx + 1 < total:
                                logger.warning(
                                    "Gemini stream key slot failed (status=%s); rotating to next key (%s/%s)",
                                    resp.status_code,
                                    idx + 2,
                                    total,
                                )
                                continue
                        yield f"data: {json.dumps({'type': 'error', 'error': _friendly_http_error(resp)})}\n\n"
                        return

                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        raw_json = line[5:].strip()
                        if not raw_json or raw_json == "[DONE]":
                            continue
                        try:
                            chunk = json.loads(raw_json)
                            candidates = chunk.get("candidates") or []
                            if not candidates:
                                continue
                            parts = candidates[0].get("content", {}).get("parts") or []
                            delta = "".join(p.get("text", "") for p in parts)
                            if delta:
                                emitted_any_chunk = True
                                yield f"data: {json.dumps({'type': 'chunk', 'text': delta})}\n\n"
                        except json.JSONDecodeError:
                            continue
                    return
        except httpx.TimeoutException:
            if not emitted_any_chunk and idx + 1 < total:
                _mark_key_cooldown(api_key, SERVER_COOLDOWN_SECONDS)
                logger.warning("Gemini stream timed out before output; rotating to next key")
                continue
            yield f"data: {json.dumps({'type': 'error', 'error': 'SAHAYAK AI timed out while answering. Please try again.'})}\n\n"
            return
        except httpx.RequestError:
            if not emitted_any_chunk:
                raise GeminiOfflineError(
                    "Could not connect to Gemini AI. Please check your network and try again."
                )
            yield f"data: {json.dumps({'type': 'error', 'error': 'Connection interrupted while streaming. Please try again.'})}\n\n"
            return


async def analyze_document_with_gemini(
    filename: str,
    mime_type: str,
    storage_path: str,
    extracted_text: str,
    language: str,
    question: Optional[str] = None,
    qa_history: Optional[List[Dict[str, str]]] = None,
    prior_analysis: Optional[str] = None,
    page_count: Optional[int] = None,
) -> tuple[str, str]:
    keys, model = ensure_gemini_pool()
    candidate_keys = _select_candidate_keys(keys)
    total = len(candidate_keys)
    lang_label = LANGUAGE_LABELS.get(language, LANGUAGE_LABELS["en"])
    page_info = f"Total pages detected: {page_count}." if page_count else ""

    if question:
        summary_context = ""
        if prior_analysis:
            summary_context = (
                "\nEarlier Document Summary (for continuity):\n"
                + prior_analysis[:2200]
                + "\n"
            )
        history_block = ""
        if qa_history:
            recent = qa_history[-10:]
            history_lines = [
                f"Q: {item.get('question', '')}\nA: {item.get('answer', '')[:500]}"
                for item in recent
            ]
            history_block = "\nPrevious Q&A on this document:\n" + "\n---\n".join(history_lines) + "\n"

        task_prompt = (
            f"The user uploaded the private document '{filename}' ({page_info}) and asked:\n\"{question}\"\n"
            f"{summary_context}"
            f"{history_block}\n"
            f"Respond strictly in {lang_label}.\n"
            "Strict Document Q&A Rules:\n"
            "- Answer using ONLY the uploaded document as your primary source, while maintaining conversation continuity with previous Q&A above.\n"
            "- Cite exact page numbers (for example, 'Page 1', 'Page 2') wherever information appears in a multi-page PDF.\n"
            "- If the user asks about a specific page number (e.g., 'Page 2'), focus on that page first and cite it clearly. "
            "If that page number does not exist in the document or the page is blank/unreadable, state that clearly without guessing.\n"
            "- Clearly separate **Facts From Document** from any brief **AI Explanation / Simple Meaning** (translate headings into the target language).\n"
            "- If the requested detail (such as a deadline, eligibility rule, fee, or document list) is NOT present or is blurry/unreadable in the document, "
            "explicitly say so rather than guessing or inventing.\n"
            "- Explain difficult legal, bureaucratic, or technical terms in plain everyday language."
        )
    else:
        task_prompt = (
            f"Analyze the uploaded document '{filename}' ({page_info}) as a public-assistance Document Intelligence system "
            f"and explain it strictly in {lang_label} for an ordinary citizen.\n"
            "Write all headings and explanations in the target language selected above.\n\n"
            "Organize clearly under these 6 numbered sections:\n"
            "1. Document Type & Summary — identify what kind of document this is (e.g., scholarship guideline, government notice, application form, certificate) and summarize its purpose.\n"
            "2. Eligibility Criteria & Key Details (From Document) — list eligibility requirements, target beneficiaries, and benefits ONLY if explicitly stated, citing exact Page numbers where available.\n"
            "3. Application Deadlines & Important Dates — list dates ONLY if explicitly visible in the document with Page numbers; if none appear, explicitly state that no deadline is mentioned.\n"
            "4. Required Documents & Application Procedure — list required papers, steps, and important conditions/warnings with Page numbers if stated.\n"
            "5. Difficult Terms Explained Simply (AI Explanation) — explain complex or official words in simple everyday language.\n"
            "6. Missing, Unclear, or Unreadable Information — explicitly list any important details (like missing dates, illegible/cut-off text, or unstated criteria) that the user must confirm with the issuing office.\n\n"
            "Never invent dates, eligibility rules, benefits, or URLs not visible in the document."
        )

    base_parts: List[dict] = [{"text": task_prompt}]

    if extracted_text.strip():
        base_parts.append({"text": f"\nPage-numbered extracted text from {filename}:\n{extracted_text[:30000]}"})

    # Attach actual document content directly: inline_data for <= 2 MB, Gemini File API for > 2 MB
    file_path = Path(storage_path)
    raw_bytes: Optional[bytes] = file_path.read_bytes() if file_path.exists() else None
    inline_part: Optional[dict] = None
    if raw_bytes is not None and len(raw_bytes) <= INLINE_FILE_THRESHOLD_BYTES:
        inline_part = {
            "inline_data": {
                "mime_type": mime_type,
                "data": base64.b64encode(raw_bytes).decode("ascii"),
            }
        }

    url = f"{GEMINI_API_BASE}/models/{model}:generateContent"
    resp: Optional[httpx.Response] = None
    last_failover_detail: Optional[str] = None

    for idx, api_key in enumerate(candidate_keys):
        parts = list(base_parts)
        uploaded_gemini_name: Optional[str] = None
        try:
            if inline_part is not None:
                parts.append(inline_part)
            elif raw_bytes is not None:
                async with httpx.AsyncClient(timeout=90.0) as upload_client:
                    uploaded_gemini_name, file_uri, initial_state = await _upload_gemini_file(
                        upload_client,
                        api_key,
                        filename,
                        mime_type,
                        raw_bytes,
                    )
                    await _wait_for_gemini_file_active(
                        upload_client,
                        api_key,
                        uploaded_gemini_name,
                        initial_state,
                    )
                parts.append(
                    {
                        "file_data": {
                            "mime_type": mime_type,
                            "file_uri": file_uri,
                        }
                    }
                )

            payload = {
                "system_instruction": {"parts": [{"text": SAHAYAK_SYSTEM_PROMPT}]},
                "contents": [{"role": "user", "parts": parts}],
                "generationConfig": {"temperature": 0.2, "maxOutputTokens": 1800},
            }

            resp = await _post_generate_content(
                url=url,
                payload=payload,
                candidate_keys=[api_key],
                timeout_seconds=75.0,
                timeout_detail="Document analysis took too long. Please try again or upload a smaller file.",
                network_detail="Could not reach the Gemini AI service to analyze this document.",
            )
            if resp.status_code < 400:
                break

            cooldown = _classify_failover_cooldown(resp)
            last_failover_detail = _friendly_http_error(resp)
            if cooldown is not None and idx + 1 < total:
                _mark_key_cooldown(api_key, cooldown)
                logger.warning(
                    "Gemini document analysis failed (status=%s); rotating to next key (%s/%s)",
                    resp.status_code,
                    idx + 2,
                    total,
                )
                continue
            break
        except _GeminiFailoverError as exc:
            last_failover_detail = exc.detail
            _mark_key_cooldown(api_key, exc.cooldown_seconds)
            if idx + 1 < total:
                logger.warning("Gemini File API key slot failed; rotating to next key (%s/%s)", idx + 2, total)
                continue
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=exc.detail,
            )
        except httpx.RequestError:
            raise GeminiOfflineError(
                "Could not reach the Gemini AI service to analyze this document."
            )
        except HTTPException as exc:
            if exc.status_code == status.HTTP_504_GATEWAY_TIMEOUT and idx + 1 < total:
                last_failover_detail = str(exc.detail)
                _mark_key_cooldown(api_key, SERVER_COOLDOWN_SECONDS)
                continue
            raise
        finally:
            if uploaded_gemini_name:
                await _delete_gemini_file(api_key, uploaded_gemini_name)

    if resp is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=last_failover_detail or "Could not analyze this document right now. Please try again.",
        )
    if resp.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=_friendly_http_error(resp),
        )

    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini could not analyze this document. Please try a clearer image or PDF.",
        )

    res_parts = candidates[0].get("content", {}).get("parts") or []
    text = "".join(p.get("text", "") for p in res_parts).strip()
    if not text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The document could not be read clearly. Please upload a clearer scan or photo.",
        )
    return text, model
