"""The recipe agent: timed transcript in, structured recipe out.

The agent keeps the cook's own words and the sensory cues that matter
("jab tak gajar ka rang gehra na ho jaye"), never invents exact quantities,
and flags every vague step so the app can show the video frame for it.
"""

from __future__ import annotations

from typing import Callable

from pydantic import BaseModel, Field

from .transcript import Segment, duration, format_for_prompt


class Ingredient(BaseModel):
    name: str = Field(description="English name, e.g. 'carrots'")
    name_local: str | None = Field(None, description="Name as the cook said it, e.g. 'gajar'")
    quantity: str | None = Field(None, description="As said or shown: '1 kg', 'two fistfuls', 'thoda sa'")
    is_estimate: bool = Field(False, description="True when the cook gave no exact measure (andaaz se)")
    note: str | None = Field(None, description="Prep or substitution notes, e.g. 'grated, red Delhi carrots'")


class Step(BaseModel):
    n: int = Field(description="Step number starting at 1")
    text: str = Field(description="Clear instruction in simple English a first-timer can follow")
    start_sec: float = Field(description="When this step starts in the video, in seconds")
    end_sec: float = Field(description="When this step ends in the video, in seconds")
    quote: str | None = Field(None, description="The cook's own words for this step, untranslated")
    heat: str | None = Field(None, description="'low', 'medium', 'high' or null")
    duration: str | None = Field(None, description="How long, if said: '10-15 min', 'till it thickens'")
    cue_from_speech: str | None = Field(
        None, description="Sensory cue that tells you the step is done: colour, smell, sound, texture"
    )
    vague: bool = Field(
        False, description="True when the cook relies on a gesture or eyeballing ('itna', 'thoda sa', 'aise')"
    )
    vague_phrase: str | None = Field(None, description="The exact vague words, e.g. 'bas itna'")
    cue_from_video: str | None = Field(None, description="Filled later by the video agent. Leave null.")


class Recipe(BaseModel):
    title: str
    title_local: str | None = None
    summary: str | None = Field(None, description="One or two warm sentences about the dish and the cook")
    servings: str | None = None
    total_time: str | None = None
    ingredients: list[Ingredient]
    steps: list[Step]
    tips: list[str] = Field(default_factory=list, description="Wisdom the cook shared: do's, don'ts, why")
    open_questions: list[str] = Field(
        default_factory=list,
        description="Things a first-timer still cannot know from this recording. Ask the cook next time.",
    )


SYSTEM_PROMPT = """You turn a recording of a home cook (often a grandmother) talking while she cooks
into a recipe a first-time cook can follow. The transcript is usually Hindi or Hinglish, with
timestamps in seconds. There may be a second speaker (a grandchild asking questions); the cook is
the one giving instructions.

Rules:
- Write each step as a short, clear instruction in simple English. Keep the cook's original words in `quote`.
- One step per distinct action. Use the transcript timestamps for start_sec and end_sec. Never invent times
  outside the transcript.
- Never invent exact quantities. If she says "thoda sa", "itna", "andaaz se", "jitna chahiye", keep that as the
  quantity and set is_estimate=true. If she gives a number, use it.
- Mark a step vague=true when doing it right depends on something she shows rather than says: a gesture,
  "itna", "aise", "ye wala", "dekho", "jab aisa ho jaye". Put those words in vague_phrase.
- Capture every sensory cue she gives (colour, smell, sound, texture, how the ghee separates) in cue_from_speech.
  These cues are the most valuable part of the recipe.
- Put her advice, reasons and warnings in tips. Put anything a beginner still cannot figure out in open_questions,
  phrased as a question to ask her.
- Leave cue_from_video null. Ignore chit-chat that is not about the cooking.
"""


def make_agent(system_prompt: str):
    """Create a Strands agent on Gemini or Amazon Bedrock. Imported lazily so tests need no cloud libraries."""
    from strands import Agent

    from . import config

    if config.model_provider() == "gemini":
        from strands.models.gemini import GeminiModel

        api_key = config.gemini_api_key()
        if not api_key:
            raise RuntimeError("GEMINI_API_KEY is not set. Add it as a GitHub secret and redeploy.")
        model = GeminiModel(
            client_args={"api_key": api_key},
            model_id=config.model_id() or "gemini-flash-latest",
            params={"temperature": 0.2},
        )
    else:
        from strands.models import BedrockModel

        model_args = {"temperature": 0.2, "region_name": config.region()}
        if config.model_id():
            model_args["model_id"] = config.model_id()
        model = BedrockModel(**model_args)
    return Agent(model=model, system_prompt=system_prompt, callback_handler=None)


def build_prompt(segments: list[Segment], dish_hint: str | None = None, cook_hint: str | None = None) -> str:
    hints = []
    if dish_hint:
        hints.append(f"The uploader says the dish is: {dish_hint}.")
    if cook_hint:
        hints.append(f"The cook is: {cook_hint}.")
    return (
        "\n".join(hints)
        + f"\nThe video is {duration(segments):.0f} seconds long.\n\nTranscript:\n"
        + format_for_prompt(segments)
    ).strip()


def normalize(recipe: Recipe, video_seconds: float) -> Recipe:
    """Sort steps by time, renumber them, and keep every timestamp inside the video."""
    limit = video_seconds if video_seconds > 0 else float("inf")
    steps = sorted(recipe.steps, key=lambda s: s.start_sec)
    for i, step in enumerate(steps, start=1):
        step.n = i
        step.start_sec = round(min(max(step.start_sec, 0.0), limit), 1)
        step.end_sec = round(min(max(step.end_sec, step.start_sec), limit), 1)
        if step.vague_phrase and not step.vague:
            step.vague = True
    recipe.steps = steps
    return recipe


def build_recipe(
    segments: list[Segment],
    dish_hint: str | None = None,
    cook_hint: str | None = None,
    agent_factory: Callable = make_agent,
) -> Recipe:
    if not segments:
        raise ValueError("The transcript is empty. Was anyone speaking in the video?")
    agent = agent_factory(SYSTEM_PROMPT)
    result = agent(build_prompt(segments, dish_hint, cook_hint), structured_output_model=Recipe)
    recipe = result.structured_output
    if recipe is None:
        raise RuntimeError("The model did not return a recipe.")
    return normalize(recipe, duration(segments))
