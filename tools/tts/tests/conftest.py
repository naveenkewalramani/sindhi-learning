from pathlib import Path

import pytest
from fakes import FakeSynth


@pytest.fixture
def synth() -> FakeSynth:
    return FakeSynth()


@pytest.fixture
def recordings(tmp_path: Path) -> Path:
    folder = tmp_path / "recordings"
    folder.mkdir()
    return folder
