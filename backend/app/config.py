"""
Central configuration & secret management.

* Loads backend/.env (KEY=VALUE lines) without overriding real environment
  variables, so deployment platforms can still inject their own values.
* Secrets (JWT signing key, file-encryption key) are generated ONCE with a
  cryptographically secure RNG and persisted in backend/secrets/ (chmod 600),
  so logins and encrypted question papers keep working across restarts and
  redeployments. Back up this folder together with database.db and uploads/.
"""
import os
import secrets as _secrets

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _load_dotenv(path: str) -> None:
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key, value = key.strip(), value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


_load_dotenv(os.path.join(BACKEND_DIR, ".env"))


def _env_bool(name: str, default: bool = False) -> bool:
    return os.getenv(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


ENVIRONMENT = os.getenv("APP_ENV", "development").lower()
IS_PRODUCTION = ENVIRONMENT == "production"

SECRETS_DIR = os.getenv("QP_SECRETS_DIR", os.path.join(BACKEND_DIR, "secrets"))
UPLOAD_DIR = os.getenv("QP_UPLOAD_DIR", os.path.join(BACKEND_DIR, "uploads"))
BACKUP_DIR = os.getenv("QP_BACKUP_DIR", os.path.join(BACKEND_DIR, "backups"))
BACKUP_KEEP = int(os.getenv("QP_BACKUP_KEEP", "30"))

for _d in (SECRETS_DIR, UPLOAD_DIR, BACKUP_DIR):
    os.makedirs(_d, exist_ok=True)
try:
    os.chmod(SECRETS_DIR, 0o700)
except OSError:
    pass

# Public self-registration is OFF: the HOD creates staff accounts.
ALLOW_PUBLIC_REGISTRATION = _env_bool("ALLOW_PUBLIC_REGISTRATION", False)

# Session length: default 8 hours, never longer than 12 hours even if .env asks for more
ACCESS_TOKEN_EXPIRE_MINUTES = min(int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "480")), 720)
MAX_FAILED_LOGINS = int(os.getenv("MAX_FAILED_LOGINS", "5"))
AUTH_RATE_LIMIT = int(os.getenv("AUTH_RATE_LIMIT", "30"))  # auth requests per IP per 5 minutes
LOCKOUT_MINUTES = int(os.getenv("LOCKOUT_MINUTES", "15"))

CORS_ORIGINS = [o.strip() for o in os.getenv(
    "CORS_ORIGINS", "http://localhost:5182,http://127.0.0.1:5182,http://localhost:5180,http://127.0.0.1:5180,http://localhost:5173,http://127.0.0.1:5173"
).split(",") if o.strip()]

# Known weak/public keys that must never be used to sign tokens
_WEAK_JWT_KEYS = {"", "qp_portal_super_secret_jwt_key_2026_safe_hash_8932479", "secret", "changeme"}


def _persisted_secret(filename: str, generator) -> str:
    path = os.path.join(SECRETS_DIR, filename)
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as fh:
            value = fh.read().strip()
        if value:
            return value
    value = generator()
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        fh.write(value)
    return value


def get_jwt_secret() -> str:
    env_key = os.getenv("SECRET_KEY", "")
    if env_key not in _WEAK_JWT_KEYS and len(env_key) >= 32:
        return env_key
    return _persisted_secret("jwt_secret.key", lambda: _secrets.token_urlsafe(64))


def get_file_encryption_key() -> bytes:
    env_key = os.getenv("QP_FILE_ENCRYPTION_KEY", "")
    if env_key:
        return env_key.encode()
    from cryptography.fernet import Fernet
    return _persisted_secret("file_encryption.key", lambda: Fernet.generate_key().decode()).encode()


# --- Mail (forwarding approved question papers to the Controller of Examinations) ---
# Without QP_SMTP_HOST the message (with both PDFs attached) is saved as an .eml file
# in backend/outbox/ instead of being sent, so nothing is lost on a development machine.
SMTP_HOST = os.getenv("QP_SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("QP_SMTP_PORT", "587"))
SMTP_USER = os.getenv("QP_SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("QP_SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("QP_SMTP_FROM", SMTP_USER or "qp-portal@srmvalliammai.ac.in").strip()
SMTP_TLS = _env_bool("QP_SMTP_TLS", True)
DEFAULT_COE_EMAIL = os.getenv("QP_COE_EMAIL", "coe@srmvalliammai.ac.in").strip()
OUTBOX_DIR = os.getenv("QP_OUTBOX_DIR", os.path.join(BACKEND_DIR, "outbox"))

# Where invite links point (the frontend address people open in the browser)
PUBLIC_URL = os.getenv("QP_PUBLIC_URL", "http://localhost:5182").rstrip("/")
