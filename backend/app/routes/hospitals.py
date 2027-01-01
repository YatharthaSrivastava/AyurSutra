import json
import re
from typing import Optional

import requests
from fastapi import APIRouter
from pydantic import BaseModel

from app.core.config import settings

router = APIRouter(prefix="/hospitals", tags=["hospitals"])


class HospitalVerifyRequest(BaseModel):
    hospital_name: str
    address: str
    city: str
    state: str
    pincode: str
    registration_number: Optional[str] = None


class HospitalVerifyResponse(BaseModel):
    verified: bool
    confidence: str  # "HIGH" | "MEDIUM" | "LOW"
    reason: str
    matched_location: str = ""
    verification_source: str  # "GEMINI_API" | "NOT_CONFIGURED" | "API_ERROR"


def _extract_json_object(text: str) -> Optional[dict]:
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned, re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    try:
        parsed = json.loads(cleaned)
        return parsed if isinstance(parsed, dict) else None
    except Exception:
        obj_match = re.search(r"\{[\s\S]*\}", cleaned)
        if not obj_match:
            return None
        try:
            parsed = json.loads(obj_match.group(0))
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None


def _call_gemini(prompt: str, api_key: str, model: str, use_search: bool) -> requests.Response:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
    }
    body: dict = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.1},
    }
    if use_search:
        body["tools"] = [{"google_search": {}}]
    else:
        body["generationConfig"]["responseMimeType"] = "application/json"

    return requests.post(url, headers=headers, json=body, timeout=20)


@router.post("/verify", response_model=HospitalVerifyResponse)
def verify_hospital_with_gemini(payload: HospitalVerifyRequest):
    api_key = (settings.gemini_api_key or "").strip()
    if not api_key:
        return HospitalVerifyResponse(
            verified=False,
            confidence="LOW",
            reason="GEMINI_API_KEY is not configured in backend/.env. Add your Gemini API key and restart the backend to enable live hospital & location verification.",
            matched_location="",
            verification_source="NOT_CONFIGURED",
        )

    prompt = (
        "You are a hospital verification assistant for an Ayurvedic & Panchakarma hospital platform in India.\n"
        "Verify whether the following hospital/clinic name and location appear real, valid, and geographically consistent "
        "(city, state, PIN code, and whether the facility or locality is genuine). "
        "Do NOT approve obvious gibberish, fake placeholders (like 'abc', 'asdf', 'test hospital'), or mismatched city/state/PIN combinations.\n\n"
        f"Hospital Name: {payload.hospital_name.strip()}\n"
        f"Address: {payload.address.strip()}\n"
        f"City: {payload.city.strip()}\n"
        f"State: {payload.state.strip()}\n"
        f"PIN Code: {payload.pincode.strip()}\n"
        f"Registration No.: {(payload.registration_number or 'Not provided').strip()}\n\n"
        "Respond strictly with a single JSON object (no extra commentary) containing:\n"
        '{"verified": boolean, "confidence": "HIGH"|"MEDIUM"|"LOW", "reason": "short one-sentence explanation", "matched_location": "verified city/area or empty string"}'
    )

    model = (settings.gemini_model or "gemini-2.5-flash").strip()

    try:
        resp = _call_gemini(prompt, api_key, model, use_search=True)
        if resp.status_code == 400:
            # Retry cleanly without google_search if the key/model tier doesn't support search grounding
            resp = _call_gemini(prompt, api_key, model, use_search=False)

        if not resp.ok:
            return HospitalVerifyResponse(
                verified=False,
                confidence="LOW",
                reason=f"Gemini API returned HTTP {resp.status_code}. Check your GEMINI_API_KEY and GEMINI_MODEL in backend/.env.",
                matched_location="",
                verification_source="API_ERROR",
            )

        data = resp.json()
        candidates = data.get("candidates") or []
        parts = (((candidates[0] if candidates else {}).get("content") or {}).get("parts")) or []
        raw_text = "".join(str(p.get("text", "")) for p in parts).strip()

        parsed = _extract_json_object(raw_text)
        if not parsed:
            return HospitalVerifyResponse(
                verified=False,
                confidence="LOW",
                reason="Gemini responded, but the verification result could not be parsed. Please double-check the hospital name and location and try again.",
                matched_location="",
                verification_source="API_ERROR",
            )

        return HospitalVerifyResponse(
            verified=bool(parsed.get("verified", False)),
            confidence=str(parsed.get("confidence", "LOW")).upper(),
            reason=str(parsed.get("reason", "")).strip()
            or ("Hospital name and location verified." if parsed.get("verified") else "Could not verify the hospital name and location."),
            matched_location=str(parsed.get("matched_location", "")).strip(),
            verification_source="GEMINI_API",
        )
    except requests.RequestException as err:
        return HospitalVerifyResponse(
            verified=False,
            confidence="LOW",
            reason=f"Could not reach Gemini API right now: {err.__class__.__name__}.",
            matched_location="",
            verification_source="API_ERROR",
        )
