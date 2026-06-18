"""GridFS-backed file storage for invoice uploads (persists across deploys).

Files are stored in MongoDB GridFS, namespaced per firm in metadata.
We keep a temporary local copy only for the duration of an extraction call,
because the LLM client reads from a path. The temp file is removed afterwards.
"""
import os
import tempfile
from pathlib import Path
from typing import Optional
from motor.motor_asyncio import AsyncIOMotorGridFSBucket
from database import client, DB_NAME

_bucket: Optional[AsyncIOMotorGridFSBucket] = None


def bucket() -> AsyncIOMotorGridFSBucket:
    global _bucket
    if _bucket is None:
        _bucket = AsyncIOMotorGridFSBucket(client[DB_NAME], bucket_name="invoice_files")
    return _bucket


async def save_bytes(filename: str, data: bytes, content_type: str,
                     firm_id: str, company_id: str) -> str:
    """Upload to GridFS, return the GridFS file id (string)."""
    file_id = await bucket().upload_from_stream(
        filename, data,
        metadata={
            "content_type": content_type,
            "firm_id": firm_id,
            "company_id": company_id,
        },
    )
    return str(file_id)


async def to_temp_path(file_id: str, suffix: str = "") -> str:
    """Download a GridFS file to a temp path for libraries that need a real filesystem path."""
    from bson import ObjectId
    fd, path = tempfile.mkstemp(suffix=suffix)
    os.close(fd)
    with open(path, "wb") as f:
        await bucket().download_to_stream(ObjectId(file_id), f)
    return path


def cleanup(path: str) -> None:
    try:
        Path(path).unlink(missing_ok=True)
    except Exception:
        pass
