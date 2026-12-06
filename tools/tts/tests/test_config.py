from pathlib import Path

import pytest

from sindhi_tts.config import ConfigError, load_env, supabase_settings


def test_env_files_merge_with_later_files_and_real_env_winning(tmp_path: Path):
    base, local = tmp_path / ".env", tmp_path / ".env.local"
    base.write_text("VITE_SUPABASE_URL=https://base.supabase.co\nA=1\n")
    local.write_text("VITE_SUPABASE_URL=https://local.supabase.co\n")
    env = load_env((base, local, tmp_path / "missing"), environ={"A": "2"})
    assert env["VITE_SUPABASE_URL"] == "https://local.supabase.co"
    assert env["A"] == "2"


def test_requires_a_secret_key():
    with pytest.raises(ConfigError, match="SUPABASE_SECRET_KEY is not set"):
        supabase_settings({"VITE_SUPABASE_URL": "https://x.supabase.co"})


def test_rejects_a_publishable_key():
    with pytest.raises(ConfigError, match="publishable key"):
        supabase_settings(
            {
                "VITE_SUPABASE_URL": "https://x.supabase.co",
                "SUPABASE_SECRET_KEY": "sb_publishable_1",
            }
        )


def test_reads_url_and_secret():
    s = supabase_settings(
        {"VITE_SUPABASE_URL": "https://x.supabase.co", "SUPABASE_SECRET_KEY": "sb_secret_1"}
    )
    assert (s.url, s.secret_key) == ("https://x.supabase.co", "sb_secret_1")
