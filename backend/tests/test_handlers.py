"""End-to-end checks of the Lambda handlers against a fake S3 (moto). No real AWS calls."""

import json

import pytest

moto = pytest.importorskip("moto")


@pytest.fixture
def aws(monkeypatch, halwa_transcript, halwa_recipe):
    monkeypatch.setenv("AWS_REGION", "us-east-1")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "test")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "test")
    monkeypatch.setenv("MEDIA_BUCKET", "andaaz-test")
    with moto.mock_aws():
        from andaaz import storage

        storage.s3.cache_clear()
        storage.s3().create_bucket(Bucket="andaaz-test")
        yield storage
        storage.s3.cache_clear()


def call(route, body=None, recipe_id=None):
    from andaaz.handlers import api

    event = {"routeKey": route, "body": json.dumps(body or {}), "pathParameters": {"id": recipe_id} if recipe_id else {}}
    resp = api(event, None)
    return resp["statusCode"], json.loads(resp["body"])


def s3_event(key):
    return {"Records": [{"s3": {"object": {"key": key}}}]}


def test_full_flow(aws, monkeypatch, halwa_transcript, halwa_recipe):
    from andaaz import handlers, pipeline
    from andaaz.recipe import Recipe

    code, up = call("POST /uploads", {"contentType": "video/mp4", "dish": "gajar ka halwa", "cook": "Dadi"})
    assert code == 200 and "uploadUrl" in up
    rid = up["id"]

    code, got = call("GET /recipes/{id}", recipe_id=rid)
    assert got["status"]["status"] == "uploading" and got["status"]["dish"] == "gajar ka halwa"

    # Transcribe would write this file; the recipe agent is faked.
    aws.put_json(aws.transcript_key(rid), halwa_transcript)
    seen = {}

    def fake_build(segments, dish, cook):
        seen.update(dish=dish, cook=cook, n=len(segments))
        return Recipe.model_validate(halwa_recipe)

    monkeypatch.setattr(pipeline, "build_recipe", fake_build)
    handlers.write_recipe(s3_event(f"transcripts/{rid}.json"), None)
    assert seen == {"dish": "gajar ka halwa", "cook": "Dadi", "n": 17}

    code, got = call("GET /recipes/{id}", recipe_id=rid)
    assert got["status"]["status"] == "ready"
    assert got["recipe"]["title"] == "Gajar ka Halwa"
    assert got["status"]["vague_steps"] == [2, 4, 6]

    code, fr = call("POST /recipes/{id}/frames", {"frames": [{"step": 2, "index": 0}, {"step": 3, "index": 0}]}, rid)
    assert code == 200 and [f["step"] for f in fr["frames"]] == [2]  # step 3 is not vague

    key = fr["frames"][0]["key"]
    aws.s3().put_object(Bucket="andaaz-test", Key=key, Body=b"jpeg")
    aws.put_json(aws.frames_ready_key(rid), {"steps": {"2": [key, "recipes/other.json"]}})

    from andaaz.cues import VideoCue

    frames_seen = []

    def fake_describe(step, frames):
        frames_seen.extend(frames)
        return VideoCue(cue="About 3 tablespoons of ghee.", confident=True)

    monkeypatch.setattr(pipeline, "describe_step", fake_describe)
    handlers.read_video_cues(s3_event(aws.frames_ready_key(rid)), None)
    assert frames_seen == [b"jpeg"]  # the key outside frames/<id>/ was ignored

    code, got = call("GET /recipes/{id}", recipe_id=rid)
    assert got["status"]["cues"] == "done"
    assert got["recipe"]["steps"][1]["cue_from_video"] == "About 3 tablespoons of ghee."

    code, _ = call("POST /recipes/{id}/frames", {"frames": []}, rid)
    assert code == 409

    code, listing = call("GET /recipes")
    assert listing["recipes"][0]["id"] == rid


def test_rejects_bad_type_and_bad_id(aws):
    assert call("POST /uploads", {"contentType": "application/pdf"})[0] == 400
    assert call("GET /recipes/{id}", recipe_id="nope")[0] == 404


def test_recipe_failure_sets_status(aws, monkeypatch, halwa_transcript):
    from andaaz import handlers, pipeline

    code, up = call("POST /uploads", {"contentType": "video/webm"})
    rid = up["id"]
    aws.put_json(aws.transcript_key(rid), halwa_transcript)

    def boom(*a):
        raise RuntimeError("model access denied")

    monkeypatch.setattr(pipeline, "build_recipe", boom)
    handlers.write_recipe(s3_event(f"transcripts/{rid}.json"), None)
    status = call("GET /recipes/{id}", recipe_id=rid)[1]["status"]
    assert status["status"] == "failed" and "model access denied" in status["error"]


def test_notes_save_replace_and_delete(aws, halwa_recipe):
    rid = call("POST /uploads", {"contentType": "video/mp4"})[1]["id"]
    route = "POST /recipes/{id}/notes"
    assert call(route, {"kind": "step", "n": 2, "text": "3 tbsp"}, rid)[0] == 409  # no recipe yet
    aws.put_json(aws.recipe_key(rid), halwa_recipe)

    call(route, {"kind": "step", "n": 2, "text": "3 tbsp", "verdict": "more"}, rid)
    call(route, {"kind": "step", "n": 2, "text": "4  tbsp", "verdict": "same"}, rid)
    call(route, {"kind": "question", "n": 1, "text": "150 ml", "verdict": "more"}, rid)
    notes = call("GET /recipes/{id}/notes", recipe_id=rid)[1]["notes"]
    got = {(n["kind"], n["n"]): (n["text"], n["verdict"]) for n in notes}
    assert got == {("step", 2): ("4 tbsp", "same"), ("question", 1): ("150 ml", None)}
    assert aws.get_json(aws.recipe_key(rid)) == halwa_recipe  # the cook's recipe is untouched

    assert call(route, {"kind": "step", "n": 2, "text": " "}, rid) == (200, {"note": None})
    assert len(call("GET /recipes/{id}/notes", recipe_id=rid)[1]["notes"]) == 1


@pytest.mark.parametrize(
    "target",
    [{"kind": "step", "n": 99}, {"kind": "step", "n": "2"}, {"kind": "question", "n": 0}, {"kind": "../x", "n": 1}, {}],
)
def test_notes_reject_unknown_targets(aws, halwa_recipe, target):
    rid = "abcdef012345"
    aws.put_json(aws.recipe_key(rid), halwa_recipe)
    assert call("POST /recipes/{id}/notes", {"text": "hi", **target}, rid)[0] == 400
