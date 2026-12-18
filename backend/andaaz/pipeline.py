"""The two agent stages, shared by the Lambda handlers and the local CLI."""

from __future__ import annotations

import logging

from . import config, storage
from .cues import apply_cue, describe_step
from .recipe import Recipe, build_recipe
from .transcript import parse_transcribe_json

log = logging.getLogger(__name__)


def make_recipe(recipe_id: str) -> Recipe:
    status = storage.get_json(storage.status_key(recipe_id)) or {}
    storage.set_status(recipe_id, "writing")
    transcript = storage.get_json(storage.transcript_key(recipe_id))
    segments = parse_transcribe_json(transcript)
    log.info("recipe %s: %d segments", recipe_id, len(segments))

    recipe = build_recipe(segments, status.get("dish"), status.get("cook"))
    storage.put_json(storage.recipe_key(recipe_id), recipe.model_dump())
    storage.set_status(
        recipe_id,
        "ready",
        title=recipe.title,
        vague_steps=[s.n for s in recipe.steps if s.vague][: config.max_cue_steps()],
    )
    return recipe


def read_cues(recipe_id: str, manifest: dict) -> Recipe:
    """manifest = {"steps": {"3": ["frames/<id>/step-3-0.jpg", ...], ...}}"""
    storage.update_status(recipe_id, cues="reading")
    recipe = Recipe.model_validate(storage.get_json(storage.recipe_key(recipe_id)))

    for step_n, keys in list(manifest.get("steps", {}).items())[: config.max_cue_steps()]:
        step = next((s for s in recipe.steps if s.n == int(step_n)), None)
        keys = [k for k in keys if isinstance(k, str) and k.startswith(f"frames/{recipe_id}/")]
        if step is None or not keys:
            continue
        try:
            frames = [storage.get_bytes(k) for k in keys[:4]]
            apply_cue(recipe, step.n, describe_step(step, frames))
        except Exception:  # one bad step should not lose the others
            log.exception("cue for step %s failed", step_n)
        storage.put_json(storage.recipe_key(recipe_id), recipe.model_dump())  # save as we go

    storage.update_status(recipe_id, cues="done")
    return recipe
