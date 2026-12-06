"""Settings from the repo's .env.local / .env (the same files the web app uses).

Secrets never come from the command line, so they stay out of shell history.
"""

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from decouple import RepositoryEnv

# tools/tts/src/sindhi_tts/config.py -> repo root
REPO_ROOT = Path(__file__).resolve().parents[4]
ENV_FILES = (REPO_ROOT / ".env", REPO_ROOT / ".env.local")  # later files win


class ConfigError(Exception):
    """A setting is missing or unsafe; the message says how to fix it."""


@dataclass(frozen=True)
class SupabaseSettings:
    url: str
    secret_key: str


def load_env(
    files: tuple[Path, ...] = ENV_FILES, environ: Mapping[str, str] = os.environ
) -> dict[str, str]:
    """Merge env files, then the real environment on top (so CI can override)."""
    values: dict[str, str] = {}
    for file in files:
        if file.exists():
            values.update(RepositoryEnv(str(file)).data)
    values.update(environ)
    return values


def supabase_settings(env: Mapping[str, str]) -> SupabaseSettings:
    url = env.get("SUPABASE_URL") or env.get("VITE_SUPABASE_URL")
    key = env.get("SUPABASE_SECRET_KEY", "")
    if not url:
        raise ConfigError("VITE_SUPABASE_URL is not set in .env.local.")
    if not key:
        raise ConfigError(
            "SUPABASE_SECRET_KEY is not set in .env.local. Create one in the Supabase "
            "dashboard → Project Settings → API Keys → Secret keys. Never prefix it with VITE_."
        )
    if key.startswith("sb_publishable_"):
        raise ConfigError(
            "SUPABASE_SECRET_KEY holds a publishable key, which cannot upload audio. "
            "Use a secret key (sb_secret_…)."
        )
    return SupabaseSettings(url=url, secret_key=key)


def export_hf_token(env: Mapping[str, str]) -> None:
    """The speech model is gated on Hugging Face; huggingface_hub reads HF_TOKEN."""
    token = env.get("HF_TOKEN")
    if token and "HF_TOKEN" not in os.environ:
        os.environ["HF_TOKEN"] = token
