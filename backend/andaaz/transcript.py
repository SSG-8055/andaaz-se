"""Turn an Amazon Transcribe result into timed segments the recipe agent can read.

Transcribe gives one item per word with start/end times. We group words into
short segments (a sentence, or a run of speech between pauses) so every step of
the recipe can point back to the exact moment in the video.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass

SENTENCE_END = {".", "?", "!", "।", "॥"}
PAUSE_SECONDS = 1.5  # a pause this long usually means a new thought (or a new action)
MAX_WORDS = 28  # keep segments short so timestamps stay precise


@dataclass
class Segment:
    start: float
    end: float
    text: str
    speaker: str | None = None

    def to_dict(self) -> dict:
        return asdict(self)


def _speaker_lookup(results: dict) -> dict[str, str]:
    """Old Transcribe output keeps speakers in a separate table keyed by start_time."""
    lookup: dict[str, str] = {}
    for seg in (results.get("speaker_labels") or {}).get("segments", []):
        for item in seg.get("items", []):
            lookup[item["start_time"]] = item.get("speaker_label") or seg.get("speaker_label")
    return lookup


def parse_transcribe_json(data: dict) -> list[Segment]:
    results = data["results"]
    items = results.get("items", [])
    speakers = _speaker_lookup(results)

    segments: list[Segment] = []
    words: list[str] = []
    start = end = 0.0
    speaker: str | None = None

    def flush() -> None:
        nonlocal words
        if words:
            segments.append(Segment(round(start, 2), round(end, 2), " ".join(words), speaker))
        words = []

    for item in items:
        alternatives = item.get("alternatives") or [{}]
        content = (alternatives[0].get("content") or "").strip()
        if not content:
            continue

        if item.get("type") == "punctuation":
            if words:
                words[-1] += content
                if content in SENTENCE_END:
                    flush()
            continue

        s = float(item["start_time"])
        e = float(item["end_time"])
        who = item.get("speaker_label") or speakers.get(item["start_time"])

        if words and (s - end > PAUSE_SECONDS or len(words) >= MAX_WORDS or (who and who != speaker)):
            flush()
        if not words:
            start = s
            speaker = who
        words.append(content)
        end = e

    flush()
    return segments


def duration(segments: list[Segment]) -> float:
    return max((s.end for s in segments), default=0.0)


def format_for_prompt(segments: list[Segment]) -> str:
    """One line per segment: [12.3s-18.9s] spk_0: text"""
    lines = []
    for s in segments:
        who = f"{s.speaker}: " if s.speaker else ""
        lines.append(f"[{s.start:.1f}s-{s.end:.1f}s] {who}{s.text}")
    return "\n".join(lines)
