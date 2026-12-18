from andaaz.transcript import duration, format_for_prompt, parse_transcribe_json


def item(word, start, end, speaker=None):
    d = {"type": "pronunciation", "start_time": str(start), "end_time": str(end), "alternatives": [{"content": word}]}
    if speaker:
        d["speaker_label"] = speaker
    return d


def punct(p):
    return {"type": "punctuation", "alternatives": [{"content": p}]}


def test_sentences_split_on_full_stop_and_danda():
    data = {"results": {"items": [item("ghee", 0, 0.4), item("dalo", 0.5, 0.9), punct("।"), item("ab", 1.0, 1.2), punct(".")]}}
    segs = parse_transcribe_json(data)
    assert [s.text for s in segs] == ["ghee dalo।", "ab."]
    assert segs[0].start == 0 and segs[0].end == 0.9


def test_long_pause_starts_new_segment():
    data = {"results": {"items": [item("itna", 0, 0.3), item("dekho", 5.0, 5.4)]}}
    assert len(parse_transcribe_json(data)) == 2


def test_speaker_change_starts_new_segment():
    data = {"results": {"items": [item("kitna", 0, 0.3, "spk_1"), item("itna", 0.4, 0.7, "spk_0")]}}
    segs = parse_transcribe_json(data)
    assert [(s.speaker, s.text) for s in segs] == [("spk_1", "kitna"), ("spk_0", "itna")]


def test_old_style_speaker_table():
    data = {
        "results": {
            "items": [item("haan", 0.0, 0.3)],
            "speaker_labels": {"segments": [{"speaker_label": "spk_0", "items": [{"start_time": "0.0", "speaker_label": "spk_0"}]}]},
        }
    }
    assert parse_transcribe_json(data)[0].speaker == "spk_0"


def test_sample_transcript(halwa_transcript):
    segs = parse_transcribe_json(halwa_transcript)
    assert len(segs) == 17
    assert segs[0].speaker == "spk_1"
    assert 120 < duration(segs) < 130
    text = format_for_prompt(segs)
    assert text.splitlines()[1].startswith("[5.0s-")
    assert "spk_0:" in text


def test_empty_transcript():
    assert parse_transcribe_json({"results": {"items": []}}) == []
