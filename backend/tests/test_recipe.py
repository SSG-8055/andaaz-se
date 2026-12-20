from types import SimpleNamespace

import pytest

from andaaz.cues import PanCheck, VideoCue, apply_cue, compare_pan
from andaaz.recipe import Recipe, build_prompt, build_recipe, normalize
from andaaz.transcript import parse_transcribe_json


def test_sample_recipe_matches_schema(halwa_recipe):
    recipe = Recipe.model_validate(halwa_recipe)
    assert recipe.steps[1].vague
    assert any(i.is_estimate for i in recipe.ingredients)


def test_normalize_sorts_clamps_and_renumbers(halwa_recipe):
    recipe = Recipe.model_validate(halwa_recipe)
    recipe.steps.reverse()
    recipe.steps[0].end_sec = 999
    recipe.steps[1].start_sec = -4
    recipe.steps[2].vague = False
    recipe.steps[2].vague_phrase = "itna"
    out = normalize(recipe, 125.0)
    assert [s.n for s in out.steps] == list(range(1, 9))
    assert all(0 <= s.start_sec <= s.end_sec <= 125 for s in out.steps)
    assert all(s.vague for s in out.steps if s.vague_phrase)


def test_prompt_contains_hints_and_timestamps(halwa_transcript):
    segs = parse_transcribe_json(halwa_transcript)
    prompt = build_prompt(segs, "gajar ka halwa", "Dadi")
    assert "gajar ka halwa" in prompt and "Dadi" in prompt
    assert "[19.0s-" in prompt


def fake_agent_factory(output):
    calls = []

    def factory(system_prompt):
        def agent(prompt, structured_output_model=None):
            calls.append((system_prompt, prompt, structured_output_model))
            return SimpleNamespace(structured_output=output)

        return agent

    factory.calls = calls
    return factory


def test_build_recipe_uses_agent_and_normalizes(halwa_transcript, halwa_recipe):
    recipe = Recipe.model_validate(halwa_recipe)
    recipe.steps[-1].end_sec = 500
    factory = fake_agent_factory(recipe)
    out = build_recipe(parse_transcribe_json(halwa_transcript), "halwa", agent_factory=factory)
    assert out.steps[-1].end_sec <= 125
    assert factory.calls[0][2] is Recipe


def test_build_recipe_rejects_empty_transcript():
    with pytest.raises(ValueError):
        build_recipe([], agent_factory=fake_agent_factory(None))


def test_build_recipe_raises_when_model_returns_nothing(halwa_transcript):
    with pytest.raises(RuntimeError):
        build_recipe(parse_transcribe_json(halwa_transcript), agent_factory=fake_agent_factory(None))


def test_apply_cue(halwa_recipe):
    recipe = Recipe.model_validate(halwa_recipe)
    apply_cue(recipe, 6, VideoCue(cue="Small steel bowl, half full.", estimated_quantity="1/3 cup", confident=False))
    assert recipe.steps[5].cue_from_video == "Small steel bowl, half full. (roughly 1/3 cup) (unclear in the video)"


def test_compare_pan_puts_the_learners_photo_last(halwa_recipe):
    step = Recipe.model_validate(halwa_recipe).steps[3]
    factory = fake_agent_factory(PanCheck(verdict="ready", advice="Pour in the milk."))
    assert compare_pan(step, [b"a", b"b"], b"mine", agent_factory=factory).verdict == "ready"
    content = factory.calls[0][1]
    assert [c["image"]["source"]["bytes"] for c in content if "image" in c] == [b"a", b"b", b"mine"]
    compare_pan(step, [], b"mine", agent_factory=factory)
    assert "no frames" in factory.calls[1][1][0]["text"]


def test_compare_pan_tells_the_model_what_it_got_wrong(halwa_recipe):
    step = Recipe.model_validate(halwa_recipe).steps[3]
    factory = fake_agent_factory(PanCheck(verdict="ready", advice="Pour in the milk."))
    measured = {"L": 52.1, "a": 20, "b": 41.5, "shine": 0.04, "texture": 3.2}
    lessons = [{"said": "not_yet", "actual": "ready", "measured": measured}, {"said": "ready", "actual": "gone_past", "measured": None}]
    compare_pan(step, [], b"mine", measured, lessons, agent_factory=factory)
    text = factory.calls[0][1][0]["text"]
    assert "You said not_yet; the family said it was ready" in text and "goldenness 42" in text
    compare_pan(step, [], b"mine", agent_factory=factory)
    assert "Past checks" not in factory.calls[1][1][0]["text"]
