import uuid
from datetime import datetime
from typing import Dict, Any, List, Optional
from fastapi import APIRouter
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.database import get_db
from app.models.schemas import (
    AppointmentCreate,
    AppointmentPaymentUpdate,
    AppointmentResponse,
)

router = APIRouter(prefix="/schedules", tags=["schedules"])

# Resilient in-memory fallback when MongoDB is unavailable locally
_MEMORY_SCHEDULES: Dict[str, Dict[str, Any]] = {}


def _serialize_schedule(doc: Dict[str, Any]) -> AppointmentResponse:
    clean = dict(doc)
    clean["id"] = str(clean.get("id") or clean.get("_id") or uuid.uuid4().hex[:8])
    clean.pop("_id", None)
    clean.setdefault("status", "SCHEDULED")
    clean.setdefault("created_at", datetime.utcnow())
    return AppointmentResponse(**clean)


@router.get("", response_model=List[AppointmentResponse])
async def get_schedules(date: Optional[str] = None, room: Optional[str] = None):
    db: AsyncIOMotorDatabase | None = get_db()
    if db is not None:
        try:
            query: Dict[str, Any] = {}
            if date:
                query["date"] = date
            if room and room != "ALL":
                query["room_name"] = room

            cursor = db.schedules.find(query).sort("start_time", 1)
            appointments: List[AppointmentResponse] = []
            async for doc in cursor:
                appointments.append(_serialize_schedule(doc))
            return appointments
        except Exception as err:
            print(f"MongoDB schedules read notice: {err}, using memory store")

    items = list(_MEMORY_SCHEDULES.values())
    if date:
        items = [i for i in items if i.get("date") == date]
    if room and room != "ALL":
        items = [i for i in items if i.get("room_name") == room]
    items.sort(key=lambda i: (i.get("date", ""), i.get("start_time", "")))
    return [_serialize_schedule(i) for i in items]


@router.post("", response_model=AppointmentResponse)
async def create_schedule(appointment: AppointmentCreate):
    db: AsyncIOMotorDatabase | None = get_db()
    apt_id = appointment.id or f"APT-{uuid.uuid4().hex[:6].upper()}"
    doc = appointment.model_dump()
    doc["id"] = apt_id
    doc["status"] = "SCHEDULED"
    doc["created_at"] = datetime.utcnow()

    if db is not None:
        try:
            await db.schedules.update_one(
                {"id": apt_id},
                {"$set": doc},
                upsert=True,
            )
            return _serialize_schedule(doc)
        except Exception as err:
            print(f"MongoDB schedules write notice: {err}, caching in memory")

    _MEMORY_SCHEDULES[apt_id] = doc
    return _serialize_schedule(doc)


@router.patch("/{apt_id}/status")
async def update_status(apt_id: str, new_status: str):
    db: AsyncIOMotorDatabase | None = get_db()
    now = datetime.utcnow()
    if db is not None:
        try:
            await db.schedules.update_one(
                {"$or": [{"id": apt_id}, {"_id": apt_id}]},
                {"$set": {"status": new_status, "updated_at": now}},
            )
        except Exception as err:
            print(f"MongoDB schedules status notice: {err}")

    if apt_id in _MEMORY_SCHEDULES:
        _MEMORY_SCHEDULES[apt_id]["status"] = new_status
        _MEMORY_SCHEDULES[apt_id]["updated_at"] = now

    return {"status": "SUCCESS", "id": apt_id, "new_status": new_status}


@router.patch("/{apt_id}/payment")
async def update_payment(apt_id: str, payload: AppointmentPaymentUpdate):
    db: AsyncIOMotorDatabase | None = get_db()
    now = datetime.utcnow()
    if db is not None:
        try:
            await db.schedules.update_one(
                {"$or": [{"id": apt_id}, {"_id": apt_id}]},
                {
                    "$set": {
                        "payment_method": payload.payment_method,
                        "payment_status": payload.payment_status,
                        "updated_at": now,
                    }
                },
            )
        except Exception as err:
            print(f"MongoDB schedules payment notice: {err}")

    if apt_id in _MEMORY_SCHEDULES:
        _MEMORY_SCHEDULES[apt_id]["payment_method"] = payload.payment_method
        _MEMORY_SCHEDULES[apt_id]["payment_status"] = payload.payment_status
        _MEMORY_SCHEDULES[apt_id]["updated_at"] = now

    return {
        "status": "SUCCESS",
        "id": apt_id,
        "payment_method": payload.payment_method,
        "payment_status": payload.payment_status,
    }


@router.delete("/{apt_id}")
async def delete_schedule(apt_id: str):
    db: AsyncIOMotorDatabase | None = get_db()
    if db is not None:
        try:
            await db.schedules.delete_one({"$or": [{"id": apt_id}, {"_id": apt_id}]})
        except Exception as err:
            print(f"MongoDB schedules delete notice: {err}")

    _MEMORY_SCHEDULES.pop(apt_id, None)
    return {"status": "SUCCESS", "id": apt_id}
