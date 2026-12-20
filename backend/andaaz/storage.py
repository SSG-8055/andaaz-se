"""S3 layout and helpers. Everything for one recipe lives under one id:

uploads/{id}/video.{ext}      the original recording (upload triggers transcription)
transcripts/{id}.json         Amazon Transcribe output (triggers the recipe agent)
recipes/{id}.json             the finished recipe
frames/{id}/step-{n}-{k}.jpg  frames the browser grabbed for vague steps
frames/{id}/ready.json        written last; triggers the video-cue agent
status/{id}.json              progress shown in the app
lessons/{id}/{n}/{time}.json  a pan check the family confirmed or corrected; the next check reads them
notes/{id}/{kind}-{n}.json    what the family learned: one file per step or question,
                              so two people saving at once never overwrite each other's notes
"""

from __future__ import annotations

import json
import time
from functools import lru_cache

from . import config


@lru_cache(maxsize=1)
def s3():
    import boto3
    from botocore.config import Config

    region = config.region()
    # Regional endpoint + SigV4 so presigned URLs work right after the bucket is created.
    return boto3.client(
        "s3",
        region_name=region,
        endpoint_url=f"https://s3.{region}.amazonaws.com",
        config=Config(signature_version="s3v4"),
    )


def video_key(recipe_id: str, ext: str) -> str:
    return f"uploads/{recipe_id}/video.{ext}"


def transcript_key(recipe_id: str) -> str:
    return f"transcripts/{recipe_id}.json"


def recipe_key(recipe_id: str) -> str:
    return f"recipes/{recipe_id}.json"


def status_key(recipe_id: str) -> str:
    return f"status/{recipe_id}.json"


def frame_key(recipe_id: str, step: int, index: int) -> str:
    return f"frames/{recipe_id}/step-{step}-{index}.jpg"


def frames_ready_key(recipe_id: str) -> str:
    return f"frames/{recipe_id}/ready.json"


def note_key(recipe_id: str, kind: str, n: int) -> str:
    return f"notes/{recipe_id}/{kind}-{n}.json"


def put_json(key: str, obj) -> None:
    s3().put_object(
        Bucket=config.media_bucket(),
        Key=key,
        Body=json.dumps(obj, ensure_ascii=False).encode(),
        ContentType="application/json",
    )


def get_json(key: str):
    try:
        body = s3().get_object(Bucket=config.media_bucket(), Key=key)["Body"].read()
    except s3().exceptions.NoSuchKey:
        return None
    return json.loads(body)


def get_bytes(key: str) -> bytes:
    return s3().get_object(Bucket=config.media_bucket(), Key=key)["Body"].read()


def step_frames(recipe_id: str, step: int) -> list[bytes]:
    """The cook's frames for a step, in time order. Empty once they expire or if the step never had any."""
    prefix = f"frames/{recipe_id}/step-{step}-"
    resp = s3().list_objects_v2(Bucket=config.media_bucket(), Prefix=prefix, MaxKeys=4)
    return [get_bytes(o["Key"]) for o in resp.get("Contents", [])]


def add_lesson(recipe_id: str, step: int, lesson: dict) -> None:
    # One file each, named by time, so two people teaching at once both count.
    put_json(f"lessons/{recipe_id}/{step}/{time.time_ns():020d}.json", lesson)


def recent_lessons(recipe_id: str, step: int, limit: int = 8) -> list[dict]:
    """The newest lessons for a step, oldest first."""
    pages = s3().get_paginator("list_objects_v2").paginate(
        Bucket=config.media_bucket(), Prefix=f"lessons/{recipe_id}/{step}/"
    )
    keys = sorted(o["Key"] for page in pages for o in page.get("Contents", []))
    return [x for x in (get_json(k) for k in keys[-limit:]) if x]


def delete(key: str) -> None:
    s3().delete_object(Bucket=config.media_bucket(), Key=key)


def list_notes(recipe_id: str) -> list[dict]:
    resp = s3().list_objects_v2(Bucket=config.media_bucket(), Prefix=f"notes/{recipe_id}/")
    return [x for x in (get_json(o["Key"]) for o in resp.get("Contents", [])) if x]


def set_status(recipe_id: str, status: str, **extra) -> dict:
    current = get_json(status_key(recipe_id)) or {"id": recipe_id, "created_at": time.time()}
    current.update(extra)
    current["status"] = status
    current["updated_at"] = time.time()
    put_json(status_key(recipe_id), current)
    return current


def update_status(recipe_id: str, **extra) -> dict:
    current = get_json(status_key(recipe_id)) or {"id": recipe_id}
    current.update(extra)
    current["updated_at"] = time.time()
    put_json(status_key(recipe_id), current)
    return current


def presign_put(key: str, content_type: str, expires: int = 900) -> str:
    return s3().generate_presigned_url(
        "put_object",
        Params={"Bucket": config.media_bucket(), "Key": key, "ContentType": content_type},
        ExpiresIn=expires,
    )


def presign_get(key: str, expires: int = 3600) -> str:
    return s3().generate_presigned_url(
        "get_object", Params={"Bucket": config.media_bucket(), "Key": key}, ExpiresIn=expires
    )


def recent_status(limit: int = 20) -> list[dict]:
    resp = s3().list_objects_v2(Bucket=config.media_bucket(), Prefix="status/", MaxKeys=1000)
    objects = sorted(resp.get("Contents", []), key=lambda o: o["LastModified"], reverse=True)[:limit]
    return [x for x in (get_json(o["Key"]) for o in objects) if x]
