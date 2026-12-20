"""AWS Lambda entry points. See template.yaml for how each one is triggered."""

from __future__ import annotations

import base64
import binascii
import json
import logging
import re
import time
import uuid
from urllib.parse import unquote_plus

from . import cues, pipeline, storage, transcribe
from .recipe import Recipe

logging.getLogger().setLevel(logging.INFO)
log = logging.getLogger(__name__)

ID_RE = re.compile(r"^[a-f0-9]{12}$")
VIDEO_TYPES = {
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
    "audio/mp4": "m4a",
    "audio/x-m4a": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
    "audio/x-wav": "wav",
    "audio/webm": "webm",
    "audio/ogg": "ogg",
}
VERDICTS = ("less", "same", "more")  # what to do next time
MAX_PHOTO_BYTES = 2_000_000  # the browser sends far less
PAN_LABELS = ("ready", "not_yet", "gone_past")
# What the browser measures in a pan photo, and the range each number can have.
MEASURES = {"L": (0, 100), "a": (-128, 128), "b": (-128, 128), "shine": (0, 1), "texture": (0, 100)}


# ---------- HTTP API ----------


def _response(status: int, body) -> dict:
    return {"statusCode": status, "headers": {"Content-Type": "application/json"}, "body": json.dumps(body)}


def _body(event) -> dict:
    raw = event.get("body") or "{}"
    try:
        if event.get("isBase64Encoded"):
            raw = base64.b64decode(raw).decode()
        body = json.loads(raw)
    except ValueError:
        return {}
    return body if isinstance(body, dict) else {}


def _clean(text, limit: int = 80) -> str | None:
    if not isinstance(text, str):
        return None
    text = " ".join(text.split())[:limit]
    return text or None


def api(event, context):
    route = event.get("routeKey", "")
    params = event.get("pathParameters") or {}
    try:
        if route == "POST /uploads":
            return create_upload(_body(event))
        if route == "GET /recipes":
            return _response(200, {"recipes": storage.recent_status()})
        recipe_id = params.get("id", "")
        if not ID_RE.match(recipe_id):
            return _response(404, {"error": "not found"})
        if route == "GET /recipes/{id}":
            return get_recipe(recipe_id)
        if route == "POST /recipes/{id}/frames":
            return create_frame_uploads(recipe_id, _body(event))
        if route == "GET /recipes/{id}/notes":
            return _response(200, {"notes": storage.list_notes(recipe_id)})
        if route == "POST /recipes/{id}/notes":
            return save_note(recipe_id, _body(event))
        if route == "POST /recipes/{id}/lessons":
            return save_lesson(recipe_id, _body(event))
        if route == "POST /recipes/{id}/retry":
            return retry_recipe(recipe_id)
        return _response(404, {"error": f"unknown route {route}"})
    except Exception as exc:
        log.exception("api error")
        return _response(500, {"error": str(exc)})


def create_upload(body: dict) -> dict:
    content_type = body.get("contentType", "video/mp4")
    ext = VIDEO_TYPES.get(content_type)
    if not ext:
        return _response(400, {"error": f"Unsupported file type {content_type}. Use MP4, WebM, M4A, MP3 or WAV."})
    recipe_id = uuid.uuid4().hex[:12]
    key = storage.video_key(recipe_id, ext)
    storage.set_status(
        recipe_id,
        "uploading",
        video_key=key,
        dish=_clean(body.get("dish")),
        cook=_clean(body.get("cook")),
    )
    return _response(
        200, {"id": recipe_id, "uploadUrl": storage.presign_put(key, content_type), "contentType": content_type}
    )


def get_recipe(recipe_id: str) -> dict:
    status = storage.get_json(storage.status_key(recipe_id))
    if not status:
        return _response(404, {"error": "not found"})
    out = {"status": status}
    if status.get("status") == "ready":
        out["recipe"] = storage.get_json(storage.recipe_key(recipe_id))
    if status.get("status") == "failed":
        out["canRetry"] = storage.get_json(storage.transcript_key(recipe_id)) is not None
    if status.get("video_key"):
        out["videoUrl"] = storage.presign_get(status["video_key"])
    return _response(200, out)


def retry_recipe(recipe_id: str) -> dict:
    """Write the recipe again after the agent failed. Saving the transcript again triggers write_recipe."""
    status = storage.get_json(storage.status_key(recipe_id)) or {}
    if status.get("status") != "failed":
        return _response(409, {"error": "this recipe has not failed"})
    transcript = storage.get_json(storage.transcript_key(recipe_id))
    if transcript is None:
        return _response(409, {"error": "there is no transcript to work from, upload the video again"})
    storage.set_status(recipe_id, "writing", error=None)
    storage.put_json(storage.transcript_key(recipe_id), transcript)
    return _response(200, {"status": "writing"})


def create_frame_uploads(recipe_id: str, body: dict) -> dict:
    status = storage.get_json(storage.status_key(recipe_id)) or {}
    if status.get("status") != "ready":
        return _response(409, {"error": "recipe not ready"})
    if status.get("cues") in ("reading", "done"):
        return _response(409, {"error": "cues already requested"})

    allowed = set(status.get("vague_steps", []))
    frames = []
    for f in (body.get("frames") or [])[:32]:
        step, index = (f.get("step"), f.get("index")) if isinstance(f, dict) else (None, None)
        if type(step) is int and type(index) is int and step in allowed and 0 <= index < 4:
            key = storage.frame_key(recipe_id, step, index)
            frames.append({"step": step, "index": index, "key": key, "url": storage.presign_put(key, "image/jpeg")})

    storage.update_status(recipe_id, cues="requested")
    ready_url = storage.presign_put(storage.frames_ready_key(recipe_id), "application/json")
    return _response(200, {"frames": frames, "readyUrl": ready_url})


def save_note(recipe_id: str, body: dict) -> dict:
    """Keep what the family used for a step, or the cook's answer to an open question.

    Notes live beside the recipe, never inside it: the cook's words and the family's stay separate,
    and the video-cue agent can rewrite the recipe without losing a note. Empty text deletes the note.
    """
    recipe = storage.get_json(storage.recipe_key(recipe_id))
    if not recipe:
        return _response(409, {"error": "recipe not ready"})

    kind, n = body.get("kind"), body.get("n")
    if kind == "step":
        valid = {s["n"] for s in recipe["steps"]}
    elif kind == "question":
        valid = set(range(1, len(recipe.get("open_questions") or []) + 1))
    else:
        valid = set()
    if type(n) is not int or n not in valid:
        return _response(400, {"error": "no such step or question"})

    key = storage.note_key(recipe_id, kind, n)
    text = _clean(body.get("text"), 300)
    if not text:
        storage.delete(key)
        return _response(200, {"note": None})
    verdict = body.get("verdict") if kind == "step" and body.get("verdict") in VERDICTS else None
    note = {"kind": kind, "n": n, "text": text, "verdict": verdict, "updated_at": time.time()}
    storage.put_json(key, note)
    return _response(200, {"note": note})


def _measured(raw) -> dict | None:
    """Keep only plain numbers in range: this text reaches the model."""
    if not isinstance(raw, dict):
        return None
    out = {}
    for name, (low, high) in MEASURES.items():
        value = raw.get(name)
        if type(value) not in (int, float) or not low <= value <= high:
            return None
        out[name] = value
    return out


def save_lesson(recipe_id: str, body: dict) -> dict:
    """The family says what a checked pan really was. The next check of that step reads it. No photo is kept."""
    recipe = storage.get_json(storage.recipe_key(recipe_id))
    if not recipe:
        return _response(409, {"error": "recipe not ready"})
    n, said, actual = body.get("n"), body.get("said"), body.get("actual")
    if type(n) is not int or n not in {s["n"] for s in recipe["steps"]}:
        return _response(400, {"error": "no such step"})
    if said not in (*PAN_LABELS, "unclear") or actual not in PAN_LABELS:
        return _response(400, {"error": "say whether it was ready, not_yet or gone_past"})
    storage.add_lesson(recipe_id, n, {"said": said, "actual": actual, "measured": _measured(body.get("measured"))})
    return _response(200, {"saved": True})


def check_pan(event, context):
    """POST /recipes/{id}/check: does the family's pan look like the cook's did at this step?

    Its own Lambda because it waits for the model. The photo is compared and dropped, never stored.
    """
    recipe_id = (event.get("pathParameters") or {}).get("id", "")
    if not ID_RE.match(recipe_id):
        return _response(404, {"error": "not found"})
    body = _body(event)
    try:
        photo = base64.b64decode(body.get("photo") or "", validate=True)
    except (TypeError, ValueError, binascii.Error):
        photo = b""
    if not photo.startswith(b"\xff\xd8") or len(photo) > MAX_PHOTO_BYTES:
        return _response(400, {"error": "send one JPEG photo under 2 MB"})
    try:
        recipe = storage.get_json(storage.recipe_key(recipe_id))
        if not recipe:
            return _response(409, {"error": "recipe not ready"})
        step = next((s for s in Recipe.model_validate(recipe).steps if s.n == body.get("n")), None)
        if step is None:
            return _response(400, {"error": "no such step"})
        check = cues.compare_pan(
            step,
            storage.step_frames(recipe_id, step.n),
            photo,
            _measured(body.get("measured")),
            storage.recent_lessons(recipe_id, step.n),
        )
        return _response(200, {"check": check.model_dump()})
    except Exception:
        log.exception("pan check failed")
        return _response(502, {"error": "the photo could not be compared, try again"})


# ---------- S3 / EventBridge triggers ----------


def _s3_keys(event):
    for record in event.get("Records", []):
        yield unquote_plus(record["s3"]["object"]["key"])


def start_transcription(event, context):
    """uploads/{id}/video.ext was uploaded."""
    for key in _s3_keys(event):
        recipe_id = key.split("/")[1]
        try:
            if transcribe.start(recipe_id, key):
                storage.set_status(recipe_id, "transcribing")
        except Exception as exc:
            log.exception("could not start transcription")
            storage.set_status(recipe_id, "failed", error=f"Could not start transcription: {exc}")


def transcription_failed(event, context):
    """EventBridge: a Transcribe job ended with FAILED."""
    name = event.get("detail", {}).get("TranscriptionJobName", "")
    recipe_id = transcribe.recipe_id_from_job(name)
    if not recipe_id:
        return
    reason = "Transcription failed."
    try:
        reason = transcribe.get(recipe_id).get("FailureReason") or reason
    except Exception:
        log.exception("could not read failure reason")
    storage.set_status(recipe_id, "failed", error=reason)


def write_recipe(event, context):
    """transcripts/{id}.json was written by Transcribe."""
    for key in _s3_keys(event):
        recipe_id = key.split("/")[-1].removesuffix(".json")
        if not ID_RE.match(recipe_id):
            continue
        try:
            pipeline.make_recipe(recipe_id)
        except Exception as exc:
            log.exception("recipe agent failed")
            storage.set_status(recipe_id, "failed", error=f"Could not write the recipe: {exc}")


def read_video_cues(event, context):
    """frames/{id}/ready.json was uploaded by the browser."""
    for key in _s3_keys(event):
        recipe_id = key.split("/")[1]
        try:
            manifest = storage.get_json(key) or {}
            pipeline.read_cues(recipe_id, manifest)
        except Exception as exc:
            log.exception("video cue agent failed")
            storage.update_status(recipe_id, cues="failed", cues_error=str(exc))
