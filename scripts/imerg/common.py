"""Shared helpers for the IMERG pipeline (offline only, never deployed)."""

from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = ROOT / "data" / "raw" / "imerg"
SHORT_NAME = "GPM_3IMERGM"


def load_env_local() -> None:
    """Load KEY=VALUE pairs from .env.local into os.environ (values are never printed)."""
    path = ROOT / ".env.local"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def login():
    """Earthdata login from EARTHDATA_USERNAME / EARTHDATA_PASSWORD."""
    import earthaccess

    load_env_local()
    if not os.environ.get("EARTHDATA_USERNAME") or not os.environ.get("EARTHDATA_PASSWORD"):
        raise SystemExit("Set EARTHDATA_USERNAME and EARTHDATA_PASSWORD in .env.local")
    auth = earthaccess.login(strategy="environment")
    if not auth.authenticated:
        raise SystemExit("Earthdata login failed: check the credentials and that GES DISC is authorised in your profile.")
    return auth
