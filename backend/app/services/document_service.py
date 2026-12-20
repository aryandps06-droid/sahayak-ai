from __future__ import annotations

import io
import os
import re
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple

from fastapi import HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from pypdf import PdfReader

from app.config import settings

ALLOWED_MIME_TYPES = {
    "application/pdf": ".pdf",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
}

GUEST_UPLOAD_TTL_SECONDS = 24 * 3600


@dataclass
class PdfExtractionResult:
    text: str
    page_count: int
    is_encrypted: bool
    has_scanned_pages: bool


def sanitize_display_filename(name: str) -> str:
    base = os.path.basename(name or "document")
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", base).strip()
    return (cleaned or "document")[:180]


def validate_magic_bytes(mime_type: str, content: bytes) -> bool:
    if mime_type == "application/pdf":
        return content.lstrip().startswith(b"%PDF")
    if mime_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if mime_type in ("image/jpeg", "image/jpg"):
        return content.startswith(b"\xff\xd8\xff")
    if mime_type == "image/webp":
        return len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    return False


def validate_image_integrity(content: bytes) -> None:
    try:
        with Image.open(io.BytesIO(content)) as img:
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded image appears corrupted or unreadable. Please upload a clear PNG, JPEG, or WEBP image.",
        )


def extract_pdf_details(content: bytes) -> PdfExtractionResult:
    """Extracts page-numbered text from text PDFs and flags scanned/encrypted PDFs."""
    try:
        reader = PdfReader(io.BytesIO(content))
        if reader.is_encrypted:
            return PdfExtractionResult(
                text="",
                page_count=len(reader.pages),
                is_encrypted=True,
                has_scanned_pages=False,
            )

        page_count = len(reader.pages)
        chunks: list[str] = []
        has_scanned_pages = False
        for idx, page in enumerate(reader.pages[:25]):
            text = (page.extract_text() or "").strip()
            if text:
                chunks.append(f"--- Page {idx + 1} ---\n{text}")
            else:
                has_scanned_pages = True
                chunks.append(f"--- Page {idx + 1} ---\n[No selectable text on this page — may be scanned image]")

        combined = "\n\n".join(chunks)[:36000]
        if page_count == 0 or not any("[No selectable text" not in c for c in chunks):
            has_scanned_pages = True
        return PdfExtractionResult(
            text=combined,
            page_count=page_count,
            is_encrypted=False,
            has_scanned_pages=has_scanned_pages,
        )
    except Exception:
        return PdfExtractionResult(
            text="",
            page_count=0,
            is_encrypted=False,
            has_scanned_pages=True,
        )


def cleanup_stale_uploads() -> None:
    """Removes abandoned upload files older than 24 hours to minimize persistent storage."""
    upload_dir = Path(settings.upload_dir)
    if not upload_dir.exists():
        return
    cutoff = time.time() - GUEST_UPLOAD_TTL_SECONDS
    for path in upload_dir.iterdir():
        if path.is_file():
            try:
                if path.stat().st_mtime < cutoff:
                    path.unlink()
            except OSError:
                pass


async def store_validated_upload(
    file: UploadFile,
) -> Tuple[str, str, int, str, str, PdfExtractionResult | None]:
    """Validates size, MIME type, magic header, and image integrity, then stores privately on disk."""
    mime_type = (file.content_type or "").lower().strip()
    if mime_type == "image/jpg":
        mime_type = "image/jpeg"
    if not mime_type or mime_type == "application/octet-stream":
        ext_lower = Path(file.filename or "").suffix.lower()
        ext_map = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
        mime_type = ext_map.get(ext_lower, mime_type)

    if mime_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, PNG, JPEG, and WEBP files are supported.",
        )

    content = await file.read()
    size = len(content)
    if size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if size > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds the 10 MB limit. Please upload a smaller PDF or image.",
        )
    if not validate_magic_bytes(mime_type, content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File contents do not match its declared file type.",
        )

    pdf_info: PdfExtractionResult | None = None
    if mime_type == "application/pdf":
        pdf_info = extract_pdf_details(content)
        if pdf_info.is_encrypted:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This PDF is password-protected. Please remove the password or upload unlocked pages.",
            )
    else:
        validate_image_integrity(content)

    display_name = sanitize_display_filename(file.filename or "document")
    ext = ALLOWED_MIME_TYPES[mime_type]
    disk_name = f"{uuid.uuid4().hex}{ext}"
    target_path = Path(settings.upload_dir) / disk_name
    target_path.write_bytes(content)

    extracted_text = pdf_info.text if pdf_info else ""
    return display_name, mime_type, size, extracted_text, str(target_path), pdf_info


def remove_stored_file(storage_path: str) -> None:
    try:
        path = Path(storage_path)
        if path.exists() and path.is_file():
            path.unlink()
    except OSError:
        pass
