"""Run the whole pipeline from your laptop, without the web app.

    python -m andaaz.cli video.mp4 --bucket my-bucket --dish "gajar ka halwa" --cook Dadi
    python -m andaaz.cli --transcript samples/transcript_halwa.json      # skip Transcribe, only Bedrock
    python -m andaaz.cli video.mp4 --transcript t.json --frames          # also run the video-cue agent (needs ffmpeg)

Writes out/<name>/recipe.json and prints the recipe.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import time
import uuid
from pathlib import Path

from .cues import apply_cue, describe_step
from .recipe import Recipe, build_recipe
from .transcript import parse_transcribe_json


def transcribe_video(video: Path, dish: str | None, cook: str | None) -> dict:
    from . import storage, transcribe

    recipe_id = uuid.uuid4().hex[:12]
    ext = video.suffix.lstrip(".").lower()
    key = storage.video_key(recipe_id, ext)
    print(f"Uploading {video.name} to s3://{os.environ['MEDIA_BUCKET']}/{key} ...")
    storage.s3().upload_file(str(video), os.environ["MEDIA_BUCKET"], key)
    storage.set_status(recipe_id, "transcribing", video_key=key, dish=dish, cook=cook)
    # When the stack is deployed, the upload itself starts a job. Only start one if none exists.
    time.sleep(3)
    try:
        transcribe.get(recipe_id)
    except Exception:
        transcribe.start(recipe_id, key)
    print("Transcribing (this takes about as long as the video) ", end="", flush=True)
    while True:
        job = transcribe.get(recipe_id)
        state = job["TranscriptionJobStatus"]
        if state == "COMPLETED":
            print(" done")
            return storage.get_json(storage.transcript_key(recipe_id))
        if state == "FAILED":
            sys.exit(f"\nTranscribe failed: {job.get('FailureReason')}")
        print(".", end="", flush=True)
        time.sleep(10)


def grab_frames(video: Path, start: float, end: float, out_dir: Path, n: int) -> list[bytes]:
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg is not installed. Install it or run without --frames.")
    out_dir.mkdir(parents=True, exist_ok=True)
    frames = []
    span = max(end - start, 1.0)
    for i in range(3):
        t = start + span * (0.15 + 0.35 * i)
        path = out_dir / f"step-{n}-{i}.jpg"
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.2f}", "-i", str(video),
             "-frames:v", "1", "-vf", "scale=640:-2", str(path)],
            check=True,
        )
        frames.append(path.read_bytes())
    return frames


def print_recipe(recipe: Recipe) -> None:
    print(f"\n# {recipe.title}" + (f" ({recipe.title_local})" if recipe.title_local else ""))
    if recipe.summary:
        print(recipe.summary)
    print("\n## Ingredients")
    for i in recipe.ingredients:
        tag = " [andaaz se]" if i.is_estimate else ""
        print(f"- {i.name}{f' ({i.name_local})' if i.name_local else ''}: {i.quantity or '?'}{tag}")
    print("\n## Steps")
    for s in recipe.steps:
        print(f"{s.n}. [{s.start_sec:.0f}s] {s.text}")
        if s.quote:
            print(f"     \"{s.quote}\"")
        if s.cue_from_speech:
            print(f"     look for: {s.cue_from_speech}")
        if s.cue_from_video:
            print(f"     in the video: {s.cue_from_video}")
    if recipe.open_questions:
        print("\n## Ask next time")
        for q in recipe.open_questions:
            print(f"- {q}")


def main(argv=None) -> None:
    p = argparse.ArgumentParser(prog="andaaz", description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    p.add_argument("video", nargs="?", type=Path, help="cooking video (mp4, webm, m4a ...)")
    p.add_argument("--transcript", type=Path, help="existing Amazon Transcribe JSON; skips Transcribe")
    p.add_argument("--bucket", help="S3 bucket for uploads (or set MEDIA_BUCKET)")
    p.add_argument("--dish", help="what is being cooked, e.g. 'gajar ka halwa'")
    p.add_argument("--cook", help="who is cooking, e.g. 'Dadi'")
    p.add_argument("--frames", action="store_true", help="run the video-cue agent on vague steps (needs ffmpeg)")
    p.add_argument("--out", type=Path, default=Path("out"))
    args = p.parse_args(argv)

    if args.bucket:
        os.environ["MEDIA_BUCKET"] = args.bucket
    if not args.transcript and not args.video:
        p.error("give a video, a --transcript, or both")

    if args.transcript:
        transcript = json.loads(args.transcript.read_text(encoding="utf-8"))
    else:
        transcript = transcribe_video(args.video, args.dish, args.cook)

    name = (args.video or args.transcript).stem
    out = args.out / name
    out.mkdir(parents=True, exist_ok=True)
    (out / "transcript.json").write_text(json.dumps(transcript, ensure_ascii=False), encoding="utf-8")

    segments = parse_transcribe_json(transcript)
    print(f"{len(segments)} transcript segments. Writing the recipe ...")
    recipe = build_recipe(segments, args.dish, args.cook)

    if args.frames:
        if not args.video:
            p.error("--frames needs the video file")
        for step in [s for s in recipe.steps if s.vague][:8]:
            print(f"Reading the video for step {step.n} ...")
            frames = grab_frames(args.video, step.start_sec, step.end_sec, out / "frames", step.n)
            apply_cue(recipe, step.n, describe_step(step, frames))

    (out / "recipe.json").write_text(json.dumps(recipe.model_dump(), ensure_ascii=False, indent=2), encoding="utf-8")
    print_recipe(recipe)
    print(f"\nSaved {out / 'recipe.json'}")


if __name__ == "__main__":
    main()
