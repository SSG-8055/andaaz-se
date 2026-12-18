"""Builds samples/transcript_halwa.json: a small, made-up Amazon Transcribe result
(Hindi, with word timestamps and two speakers) for tests and offline demos.

Run: python samples/make_sample_transcript.py
"""

import json
from pathlib import Path

# (start second, speaker, sentence). spk_0 = Dadi, spk_1 = grandchild.
LINES = [
    (2.0, "spk_1", "दादी आज गाजर का हलवा सिखाओ।"),
    (5.0, "spk_0", "हाँ बेटा देखो पहले एक किलो गाजर लो लाल वाली दिल्ली की गाजर।"),
    (11.0, "spk_0", "इनको धो के छील के कद्दूकस कर लो मोटा मोटा।"),
    (19.0, "spk_0", "अब कड़ाही में घी डालो बस इतना।"),
    (25.0, "spk_1", "कितना दादी चम्मच से?"),
    (28.0, "spk_0", "अंदाज़ से बेटा इतना जितना हाथ में आए।"),
    (34.0, "spk_0", "गाजर डालो और धीमी आँच पे भूनो दस पंद्रह मिनट।"),
    (44.0, "spk_0", "देखो जब तक रंग गहरा ना हो जाए और कच्ची खुशबू ना जाए तब तक चलाते रहो।"),
    (56.0, "spk_0", "अब दूध डालो एक लीटर फुल क्रीम वाला।"),
    (63.0, "spk_0", "दूध तब डालना जब गाजर ऐसी दिखे देखो ऐसी नरम।"),
    (71.0, "spk_0", "अब इसको पकने दो जब तक दूध सूख ना जाए बीच बीच में चलाते रहना वरना नीचे लग जाएगा।"),
    (86.0, "spk_0", "अब चीनी डालो थोड़ी सी ज़्यादा नहीं ये वाली कटोरी आधी।"),
    (95.0, "spk_0", "चीनी डालते ही ये फिर से पतला हो जाएगा घबराना मत।"),
    (103.0, "spk_0", "फिर से भूनो जब तक घी किनारे छोड़ने ना लगे।"),
    (112.0, "spk_0", "आखिर में इलायची पाउडर और काजू बादाम डाल दो जितना चाहिए।"),
    (121.0, "spk_1", "बस हो गया?"),
    (123.0, "spk_0", "हाँ बस गरम गरम खाओ।"),
]

WORD_SECONDS = 0.42


def build() -> dict:
    items = []
    for start, speaker, sentence in LINES:
        t = start
        for word in sentence.rstrip("।?").split():
            items.append(
                {
                    "type": "pronunciation",
                    "start_time": f"{t:.2f}",
                    "end_time": f"{t + WORD_SECONDS - 0.05:.2f}",
                    "speaker_label": speaker,
                    "alternatives": [{"confidence": "0.93", "content": word}],
                }
            )
            t += WORD_SECONDS
        items.append({"type": "punctuation", "alternatives": [{"confidence": "0.0", "content": sentence[-1]}]})
    text = " ".join(line for _, _, line in LINES)
    return {
        "jobName": "andaaz-sample",
        "status": "COMPLETED",
        "results": {"transcripts": [{"transcript": text}], "items": items},
    }


if __name__ == "__main__":
    out = Path(__file__).with_name("transcript_halwa.json")
    out.write_text(json.dumps(build(), ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {out}")
