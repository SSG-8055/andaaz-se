"""Settings read from environment variables, so the same code runs in Lambda and locally."""

import os


def env(name: str, default: str | None = None) -> str | None:
    value = os.environ.get(name)
    return value if value not in (None, "") else default


def media_bucket() -> str:
    bucket = env("MEDIA_BUCKET")
    if not bucket:
        raise RuntimeError("MEDIA_BUCKET is not set. Export it or pass --bucket to the CLI.")
    return bucket


def region() -> str:
    return env("AWS_REGION", env("AWS_DEFAULT_REGION", "us-east-1"))


# Which model provider the Strands agents use: "gemini" (Google AI Studio API key)
# or "bedrock" (needs Bedrock model access on the AWS account).
def model_provider() -> str:
    return env("MODEL_PROVIDER", "gemini").lower()


def gemini_api_key() -> str | None:
    return env("GEMINI_API_KEY")


# Model id for the chosen provider. Empty = a sensible default
# ("gemini-flash-latest" for Gemini, the Strands default for Bedrock).
def model_id() -> str | None:
    return env("MODEL_ID")


# "hi-IN" (Hindi), "en-IN" (Indian English), or "auto" to let Transcribe detect
# Hindi/English switching inside one recording (needs LANGUAGE_OPTIONS).
def language_mode() -> str:
    return env("LANGUAGE_MODE", "hi-IN")


def language_options() -> list[str]:
    return [x.strip() for x in env("LANGUAGE_OPTIONS", "hi-IN,en-IN").split(",") if x.strip()]


def speaker_labels() -> bool:
    return env("SPEAKER_LABELS", "true").lower() == "true"


def max_cue_steps() -> int:
    return int(env("MAX_CUE_STEPS", "8"))
