"""Start and check Amazon Transcribe jobs."""

from __future__ import annotations

from functools import lru_cache

from . import config, storage

# Formats Amazon Transcribe accepts. A .mov from an iPhone usually works when
# remuxed to .mp4 first: ffmpeg -i in.mov -c copy out.mp4
SUPPORTED = {"mp4", "m4a", "mp3", "wav", "flac", "ogg", "webm", "amr"}


@lru_cache(maxsize=1)
def client():
    import boto3

    return boto3.client("transcribe", region_name=config.region())


def job_name(recipe_id: str) -> str:
    return f"andaaz-{recipe_id}"


def recipe_id_from_job(name: str) -> str | None:
    return name[len("andaaz-") :] if name.startswith("andaaz-") else None


def start(recipe_id: str, media_key: str) -> bool:
    """Start the job. False if it already exists: S3 can deliver the same upload event twice."""
    ext = media_key.rsplit(".", 1)[-1].lower()
    params = {
        "TranscriptionJobName": job_name(recipe_id),
        "Media": {"MediaFileUri": f"s3://{config.media_bucket()}/{media_key}"},
        "OutputBucketName": config.media_bucket(),
        "OutputKey": storage.transcript_key(recipe_id),
    }
    if ext in SUPPORTED:
        params["MediaFormat"] = ext

    mode = config.language_mode()
    if mode == "auto":
        # Hindi and English mixed inside the same recording.
        params["IdentifyMultipleLanguages"] = True
        params["LanguageOptions"] = config.language_options()
    else:
        params["LanguageCode"] = mode
        if config.speaker_labels():
            params["Settings"] = {"ShowSpeakerLabels": True, "MaxSpeakerLabels": 3}

    try:
        client().start_transcription_job(**params)
    except client().exceptions.ConflictException:
        return False
    return True


def get(recipe_id: str) -> dict:
    return client().get_transcription_job(TranscriptionJobName=job_name(recipe_id))["TranscriptionJob"]
