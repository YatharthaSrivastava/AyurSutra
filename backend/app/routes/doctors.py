from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_db
from app.models.schemas import (
    DoctorApplicationCreate,
    DoctorApplicationResponse,
    DoctorApplicationStatusUpdate,
)

router = APIRouter(prefix="/doctors", tags=["doctors"])

# Resilient in-memory fallback when MongoDB is unavailable locally
_MEMORY_DOCTOR_APPS: Dict[str, Dict[str, Any]] = {}

_ALLOWED_STATUSES = {"PENDING_REVIEW", "VERIFIED", "REJECTED"}


def _key_for(uid: str, email: str) -> str:
    return (email or uid).strip().lower()


def _serialize_app(doc: Dict[str, Any]) -> DoctorApplicationResponse:
    clean = dict(doc)
    clean.pop("_id", None)
    clean.pop("key", None)
    clean.setdefault("verification_status", "PENDING_REVIEW")
    clean.setdefault("updated_at", datetime.now(timezone.utc))
    return DoctorApplicationResponse(**clean)


@router.get("/applications", response_model=List[DoctorApplicationResponse])
async def list_doctor_applications(status_filter: Optional[str] = None):
    db: AsyncIOMotorDatabase | None = get_db()
    if db is not None:
        try:
            query: Dict[str, Any] = {}
            if status_filter and status_filter in _ALLOWED_STATUSES:
                query["verification_status"] = status_filter
            cursor = db.doctor_applications.find(query).sort("updated_at", -1)
            results: List[DoctorApplicationResponse] = []
            async for doc in cursor:
                results.append(_serialize_app(doc))
            return results
        except Exception as err:
            print(f"MongoDB doctor_applications read notice: {err}, using memory store")

    items = list(_MEMORY_DOCTOR_APPS.values())
    if status_filter and status_filter in _ALLOWED_STATUSES:
        items = [i for i in items if i.get("verification_status") == status_filter]
    items.sort(key=lambda i: str(i.get("updated_at", "")), reverse=True)
    return [_serialize_app(i) for i in items]


@router.get("/applications/{identifier}", response_model=DoctorApplicationResponse)
async def get_doctor_application(identifier: str):
    key = identifier.strip().lower()
    db: AsyncIOMotorDatabase | None = get_db()
    if db is not None:
        try:
            doc = await db.doctor_applications.find_one(
                {"$or": [{"uid": identifier}, {"email": key}, {"key": key}]}
            )
            if doc:
                return _serialize_app(doc)
        except Exception as err:
            print(f"MongoDB doctor_applications lookup notice: {err}")

    for k, doc in _MEMORY_DOCTOR_APPS.items():
        if k == key or doc.get("uid") == identifier or doc.get("email", "").lower() == key:
            return _serialize_app(doc)

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Doctor verification application not found.",
    )


@router.post("/applications", response_model=DoctorApplicationResponse)
async def submit_doctor_application(payload: DoctorApplicationCreate):
    db: AsyncIOMotorDatabase | None = get_db()
    now = datetime.now(timezone.utc)
    key = _key_for(payload.uid, payload.email)

    doc = payload.model_dump()
    doc["key"] = key
    doc["email"] = payload.email.strip().lower()
    doc["submitted_at"] = payload.submitted_at or now.isoformat()
    doc["verification_status"] = "PENDING_REVIEW"
    doc["reviewed_at"] = None
    doc["review_note"] = None
    doc["updated_at"] = now

    if db is not None:
        try:
            await db.doctor_applications.update_one(
                {"key": key},
                {"$set": doc},
                upsert=True,
            )
            return _serialize_app(doc)
        except Exception as err:
            print(f"MongoDB doctor_applications write notice: {err}, caching in memory")

    _MEMORY_DOCTOR_APPS[key] = doc
    return _serialize_app(doc)


@router.patch("/applications/{identifier}/status", response_model=DoctorApplicationResponse)
async def update_doctor_application_status(
    identifier: str,
    payload: DoctorApplicationStatusUpdate,
):
    new_status = payload.verification_status.upper().strip()
    if new_status not in _ALLOWED_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid verification status. Must be one of {sorted(_ALLOWED_STATUSES)}.",
        )

    now = datetime.now(timezone.utc)
    reviewed_at = None if new_status == "PENDING_REVIEW" else now.isoformat()
    key = identifier.strip().lower()
    updates = {
        "verification_status": new_status,
        "reviewed_at": reviewed_at,
        "review_note": payload.review_note,
        "updated_at": now,
    }

    db: AsyncIOMotorDatabase | None = get_db()
    if db is not None:
        try:
            res = await db.doctor_applications.find_one_and_update(
                {"$or": [{"uid": identifier}, {"email": key}, {"key": key}]},
                {"$set": updates},
                return_document=True,
            )
            if res:
                return _serialize_app(res)
        except Exception as err:
            print(f"MongoDB doctor_applications status update notice: {err}")

    for k, doc in _MEMORY_DOCTOR_APPS.items():
        if k == key or doc.get("uid") == identifier or doc.get("email", "").lower() == key:
            doc.update(updates)
            return _serialize_app(doc)

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Doctor verification application not found.",
    )
