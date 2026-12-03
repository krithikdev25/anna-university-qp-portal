"""
Secure question-paper file storage
----------------------------------
* Files are encrypted at rest with Fernet (AES-128-CBC + HMAC-SHA256). A
  stolen uploads/ folder or disk image is useless without the key, and any
  tampering with a stored file is detected (HMAC) when it is read.
* Content is checked against its extension using magic bytes, so a renamed
  executable/script cannot be uploaded as a ".pdf".
* Stored names are random UUIDs (no user-controlled path components ->
  no path traversal). Files are never deleted, preserving history.
* Legacy (pre-encryption) files keep working: they are read as plain bytes.
* Stored paths are resolved against UPLOAD_DIR by file name, so records keep
  working if the project folder is moved or redeployed.
"""
import os
import re
import uuid
from typing import Iterable, Tuple
from urllib.parse import quote

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, UploadFile, status
from fastapi.responses import Response

from app.config import UPLOAD_DIR, get_file_encryption_key

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
ENCRYPTED_SUFFIX = ".enc"

_fernet = None


def _cipher() -> Fernet:
    global _fernet
    if _fernet is None:
        _fernet = Fernet(get_file_encryption_key())
    return _fernet


# extension -> list of accepted leading byte signatures
_MAGIC = {
    ".pdf": [b"%PDF-"],
    ".docx": [b"PK\x03\x04"],
    ".xlsx": [b"PK\x03\x04"],
    ".pptx": [b"PK\x03\x04"],
    ".doc": [b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"],
    ".xls": [b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"],
    ".png": [b"\x89PNG\r\n\x1a\n"],
    ".jpg": [b"\xff\xd8\xff"],
    ".jpeg": [b"\xff\xd8\xff"],
}


def safe_display_name(filename: str) -> str:
    """Strip any path and dangerous characters from a user-supplied file name."""
    name = os.path.basename((filename or "").replace("\\", "/")).strip()
    name = re.sub(r"[^\w.\- ()&]+", "_", name)[:150]
    return name or "document"


def _read_limited(file: UploadFile) -> bytes:
    data = file.file.read(MAX_FILE_SIZE + 1)
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail="File size exceeds maximum allowed limit of 20MB.")
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The uploaded file is empty.")
    return data


def validate_and_read(file: UploadFile, allowed_extensions: Iterable[str]) -> Tuple[bytes, str, str]:
    """Returns (content, extension, safe original name) or raises 400."""
    original = safe_display_name(file.filename or "")
    ext = os.path.splitext(original)[1].lower()
    allowed = {e.lower() for e in allowed_extensions}
    if ext not in allowed:
        pretty = ", ".join(sorted(e.strip(".").upper() for e in allowed))
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Invalid file type '{ext or 'none'}'. Allowed types: {pretty}")
    content = _read_limited(file)
    signatures = _MAGIC.get(ext)
    if signatures and not any(content.startswith(sig) for sig in signatures):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"The file content does not match its '{ext}' extension. Upload a genuine {ext.strip('.').upper()} file.")
    return content, ext, original


def store_encrypted(content: bytes, ext: str, subdir: str = "") -> str:
    """Encrypts and writes content; returns the absolute stored path."""
    target_dir = os.path.join(UPLOAD_DIR, subdir) if subdir else UPLOAD_DIR
    os.makedirs(target_dir, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}{ENCRYPTED_SUFFIX}"
    path = os.path.join(target_dir, stored_name)
    token = _cipher().encrypt(content)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as fh:
        fh.write(token)
        fh.flush()
        os.fsync(fh.fileno())
    return path


def save_upload(file: UploadFile, allowed_extensions: Iterable[str], subdir: str = "") -> Tuple[str, str]:
    """Validate + encrypt + store. Returns (stored_path, safe_original_filename)."""
    content, ext, original = validate_and_read(file, allowed_extensions)
    return store_encrypted(content, ext, subdir), original


def resolve_path(stored_path: str) -> str:
    """Finds the file even if the project folder was moved/redeployed."""
    if not stored_path:
        return ""
    if os.path.exists(stored_path):
        return stored_path
    name = os.path.basename(stored_path)
    for candidate in (os.path.join(UPLOAD_DIR, name), os.path.join(UPLOAD_DIR, "hod_reference", name)):
        if os.path.exists(candidate):
            return candidate
    return ""


def file_exists(stored_path: str) -> bool:
    return bool(resolve_path(stored_path))


def read_plain(stored_path: str) -> bytes:
    path = resolve_path(stored_path)
    if not path:
        raise HTTPException(status_code=404, detail="File content not found on server storage.")
    with open(path, "rb") as fh:
        data = fh.read()
    if path.endswith(ENCRYPTED_SUFFIX):
        try:
            return _cipher().decrypt(data)
        except InvalidToken:
            raise HTTPException(status_code=500, detail="File integrity check failed. The stored file may have been tampered with.")
    return data  # legacy unencrypted file


def secure_download_response(stored_path: str, filename: str) -> Response:
    content = read_plain(stored_path)
    display = safe_display_name(filename)
    ascii_name = display.encode("ascii", "ignore").decode() or "document"
    return Response(
        content=content,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(display)}",
            "Cache-Control": "no-store, max-age=0",
            "X-Content-Type-Options": "nosniff",
        },
    )


def encrypt_legacy_copy(stored_path: str) -> str:
    """
    Writes an encrypted copy of an old plain-text file and verifies it.
    Returns the new path ("" if nothing to do). The caller updates the DB
    record FIRST and only then removes the plain file.
    """
    path = resolve_path(stored_path)
    if not path or path.endswith(ENCRYPTED_SUFFIX):
        return ""
    with open(path, "rb") as fh:
        plain = fh.read()
    ext = os.path.splitext(path)[1].lower()
    subdir = "hod_reference" if os.path.basename(os.path.dirname(path)) == "hod_reference" else ""
    new_path = store_encrypted(plain, ext, subdir)
    if read_plain(new_path) != plain:
        os.remove(new_path)
        return ""
    return new_path
