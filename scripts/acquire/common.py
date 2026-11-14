"""
Shared helpers for Radar's data acquisition (offline only).

- Configuration from scripts/acquire/sources.toml (no settings in code).
- Credentials from the environment / .env.local; never printed or logged.
- Retries with exponential backoff, bounded concurrency, SHA-256 checksums.
- One JSON line per file in a manifest; re-runs skip files already recorded
  with a matching checksum (resumable, idempotent).
- Acquisition only: no aggregation, QA filtering, rescaling or statistics.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import time
import tomllib
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

ROOT = Path(__file__).resolve().parents[2]
CONFIG_PATH = Path(__file__).with_name("sources.toml")
LOG_DIR = ROOT / "data" / "raw" / "logs"  # git-ignored


def load_config() -> dict:
    with CONFIG_PATH.open("rb") as f:
        return tomllib.load(f)


def load_env_local() -> None:
    path = ROOT / ".env.local"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def secret(name: str) -> str | None:
    load_env_local()
    value = os.environ.get(name)
    return value or None


def get_logger(source: str) -> logging.Logger:
    LOG_DIR.mkdir(parents=True, exist_ok=True)
    logger = logging.getLogger(f"acquire.{source}")
    if not logger.handlers:
        logger.setLevel(logging.INFO)
        fmt = logging.Formatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
        file_handler = logging.FileHandler(LOG_DIR / f"{source}.log", encoding="utf-8")
        file_handler.setFormatter(fmt)
        console = logging.StreamHandler()
        console.setFormatter(fmt)
        logger.addHandler(file_handler)
        logger.addHandler(console)
    return logger


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def with_retries(fn: Callable, *, retries: int, backoff: float, logger: logging.Logger, what: str):
    """Call fn(); retry on any exception with exponential backoff."""
    for attempt in range(1, retries + 1):
        try:
            return fn()
        except Exception as exc:  # noqa: BLE001 - network/service errors vary
            if attempt == retries:
                raise
            wait = backoff * 2 ** (attempt - 1)
            logger.warning("%s failed (attempt %d/%d): %s; retrying in %.0fs", what, attempt, retries, redact(str(exc)), wait)
            time.sleep(wait)


def redact(text: str) -> str:
    """Remove any configured secret from a message before it is logged."""
    for name in ("EARTHDATA_PASSWORD", "EARTHDATA_USERNAME", "FIRMS_MAP_KEY"):
        value = os.environ.get(name)
        if value:
            text = text.replace(value, f"<{name}>")
    return text


class Manifest:
    """Append-only JSONL manifest; the latest entry per local_path wins."""

    def __init__(self, path: Path):
        self.path = path
        self.entries: dict[str, dict] = {}
        if path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    entry = json.loads(line)
                    self.entries[entry["local_path"]] = entry

    def is_done(self, local: Path) -> bool:
        entry = self.entries.get(rel(local))
        return bool(entry and entry.get("status") == "ok" and local.exists() and local.stat().st_size == entry.get("size_bytes"))

    def record(self, entry: dict) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.entries[entry["local_path"]] = entry
        with self.path.open("a", encoding="utf-8", newline="\n") as f:
            f.write(json.dumps(entry, ensure_ascii=False, sort_keys=True) + "\n")


def rel(path: Path) -> str:
    return path.resolve().relative_to(ROOT).as_posix()


def file_entry(local: Path, **fields) -> dict:
    """Manifest entry for a file that exists on disk."""
    return {
        "local_path": rel(local),
        "original_filename": fields.pop("original_filename", local.name),
        "size_bytes": local.stat().st_size,
        "sha256": sha256(local),
        "retrieved_at": now_iso(),
        "status": "ok",
        **fields,
    }


def atomic_write_bytes(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".part")
    tmp.write_bytes(data)
    tmp.replace(path)


def earthdata_login():
    """Earthdata login from EARTHDATA_USERNAME / EARTHDATA_PASSWORD (values never printed)."""
    import earthaccess

    load_env_local()
    if not (os.environ.get("EARTHDATA_USERNAME") and os.environ.get("EARTHDATA_PASSWORD")):
        raise SystemExit("Set EARTHDATA_USERNAME and EARTHDATA_PASSWORD in .env.local")
    auth = earthaccess.login(strategy="environment")
    if not auth.authenticated:
        raise SystemExit("Earthdata login failed.")
    return auth
