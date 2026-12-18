import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))


@pytest.fixture
def halwa_transcript():
    return json.loads((ROOT / "samples" / "transcript_halwa.json").read_text(encoding="utf-8"))


@pytest.fixture
def halwa_recipe():
    return json.loads((ROOT / "samples" / "recipe_halwa.json").read_text(encoding="utf-8"))
