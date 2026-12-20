# Andaaz Se

**Dadi never measured. Now you don't have to guess.**

Record your dadi making gajar ka halwa and Andaaz Se turns her running commentary into a recipe a first-timer can follow. It keeps her own words, keeps the cues that matter ("carrots should look like *this* before the milk goes in"), and for every *thoda sa* and *bas itna* it shows you the moment in the video and describes what she actually did.

Built for Winter Hacks with **Amazon Transcribe**, **Strands Agents** (on Amazon Bedrock) and **Amazon S3**.

## The hard part, and how we handle it

The hard part is lining up what she *says* with what she *does*, especially when "thoda sa" comes with a gesture the microphone can't capture.

1. **Every word has a timestamp.** Amazon Transcribe returns word-level times, and we group them into short segments (by sentence, pause and speaker).
2. **Every step points back to the video.** The recipe agent writes each step with `start_sec` and `end_sec` taken from those segments, so you can jump straight to that moment.
3. **Vague steps are flagged, not guessed.** The agent never invents an exact quantity. It marks steps that depend on a gesture ("itna", "aise", "jab aisa ho jaye") as `vague` and keeps her words.
4. **The video fills the gap.** For each vague step the browser grabs three frames from that moment and a second Strands agent (vision) describes what to look for: "about 3 heaped tablespoons of ghee", "carrots shrunk to two-thirds and glossy".
5. **What still can't be known becomes a question.** The recipe ends with "Ask Dadi next time", for things like the size of her katori.

## How it works

```
Browser ──POST /uploads──► API Lambda ──► presigned S3 URL
   │
   └─PUT video──► S3 uploads/{id}/video.mp4
                      │ (S3 event)
                      ▼
              StartTranscription Lambda ──► Amazon Transcribe (hi-IN, speaker labels)
                                                   │
                                  S3 transcripts/{id}.json
                                                   │ (S3 event)
                                                   ▼
                                     WriteRecipe Lambda ── Strands recipe agent (Bedrock)
                                                   │
                                     S3 recipes/{id}.json  ◄── GET /recipes/{id} (browser polls)
                                                   │
Browser grabs frames for vague steps ──PUT──► S3 frames/{id}/…  + ready.json
                                                   │ (S3 event)
                                                   ▼
                                     ReadVideoCues Lambda ── Strands vision agent (Bedrock)
                                                   │
                                     recipe updated with "Seen in the video"
```

A failed Transcribe job is caught by an EventBridge rule, so the app shows a real error instead of spinning forever.

## Cooking from it

**Cook mode** ("Start cooking" on any recipe) shows one step at a time, large enough to read from the stove, and keeps the screen on.

- **Watch** plays only that step's moment from the video, then stops.
- **Timers** start at the low end ("10-15 min" rings at 10) and say *check now* with her cue, not *done*. Several can run at once.
- **Does mine look right?** Photograph your pan and a vision agent compares it with the cook's own frames for that step: looks right, not yet, or gone past, and what to do next. The photo isn't stored. It never judges whether food is safe to eat.
- **Picks up where you left off**, timers included, if the phone reloads the page or you close it (kept in your browser for 12 hours).
- **Voice** (off by default) understands "aage", "peeche", "phir se" and "timer", and their English equivalents. It uses the browser's speech recognition, which may send audio to the browser vendor. Browsers without it hide the button.

**Your andaaz** closes the loop. On each vague step, write what worked for you and whether to use less, the same or more next time. When Dadi answers an open question, save her answer under it. Notes are stored separately in `notes/{id}/`, so her words are never overwritten. In demo mode they stay in your browser.

Like the rest of the API, notes have no sign-in yet: anyone with the API URL can read or change them.

**Cooking for more people?** Pick ½×, 2× or 3× above the ingredients. Plain numbers are scaled ("1 kg" becomes "2 kg"). Vague amounts keep her words ("2× bas itna"), because scaling must not invent a measure either. Step text and times stay as recorded, and the app says so.

**Share** sends the recipe as text with a link, through the phone's share sheet (WhatsApp, Messages and so on) or the clipboard. There is no sign-in, so anyone with the link can open the recipe and its video.

## Learning to cook by andaaz

**Learn** has eight practice recipes, from masala chai to besan ladoo. Each teaches one cue, such as catching milk as it rises or roasting by smell. They were written for this app, not taken from a recording, and the app says so. Search them by ingredient, tick them off by finishing them in cook mode, and test yourself with the quiz. Progress stays in your browser. To add a recipe, add an entry to `frontend/library.js`.

**The background** is a small kitchen: steam rises and the spices of the open recipe drift past. It stands still for people who prefer reduced motion, pauses in cook mode and hidden tabs, and can be turned off in the footer.

## Repository layout

```
template.yaml            AWS SAM: bucket, HTTP API, 6 Lambda functions, EventBridge rule
backend/andaaz/
  transcript.py          Transcribe JSON -> timed segments
  recipe.py              recipe schema + Strands recipe agent
  cues.py                Strands vision agents: vague steps, and comparing your pan
  transcribe.py          start/check Transcribe jobs
  storage.py             S3 layout, status, presigned URLs
  pipeline.py            the two agent stages (shared by Lambda and CLI)
  handlers.py            Lambda entry points
  cli.py                 run everything from your laptop
backend/tests/           pytest (fake S3 via moto, fake agents; no AWS needed)
frontend/                static site: index.html, app.js, cook.js (cook mode), notes.js (your andaaz), check.js (does mine look right?), scale.js (servings), share.js, learn.js and library.js (practice recipes, quiz), backdrop.js (moving background), style.css, config.js
samples/                 sample Hindi transcript + the recipe it produces (used by demo mode)
```

## Run it

### 0. What you need

- An AWS account and the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), signed in (`aws configure`).
- The [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html).
- Python 3.14 (or Docker, then use `sam build --use-container`).
- Bedrock model access. Use **us-east-1** or **us-west-2**. Open the Bedrock console in that region and make sure you can use an Anthropic Claude model (first-time Anthropic use may ask for a short use-case form). By default Strands uses `global.anthropic.claude-sonnet-4-6`. To use another model, pass `ModelId` when deploying.

### 1. Try the frontend with no backend

```bash
python -m http.server 8080 -d frontend
# open http://localhost:8080/#/demo
```

### 2. Deploy the backend

```bash
sam build
sam deploy --guided
#   Stack name: andaaz-se        (lowercase; it becomes part of the bucket name)
#   Region: us-east-1
#   ModelId: (leave empty, or e.g. global.anthropic.claude-sonnet-4-6)
#   LanguageMode: hi-IN          (or "auto" for heavy Hindi/English switching)
#   AllowedOrigin: *             (tighten to your site URL once it is deployed)
```

Copy the `ApiUrl` output into `frontend/config.js`:

```js
window.ANDAAZ_API = "https://abc123.execute-api.us-east-1.amazonaws.com";
```

### 3. Host the frontend

Easiest: **AWS Amplify Hosting → Deploy without Git**, then upload a zip of the `frontend/` folder. Or connect this GitHub repo in Amplify and set the app root to `frontend`. Then redeploy the backend with `AllowedOrigin` set to your Amplify URL.

### 4. Command line (no web app)

```bash
cd backend
pip install -r requirements.txt
export AWS_REGION=us-east-1

# Only the recipe agent, on the bundled sample transcript (needs Bedrock only):
python -m andaaz.cli --transcript ../samples/transcript_halwa.json --dish "gajar ka halwa" --cook Dadi

# Full run on your own video (uploads to the bucket, runs Transcribe, then the agents):
python -m andaaz.cli dadi.mp4 --bucket <MediaBucketName output> --dish "gajar ka halwa" --cook Dadi --frames
```

`--frames` needs `ffmpeg` installed and runs the video-cue agent on the vague steps.

### 5. Tests

```bash
pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
```

The tests use a fake S3 and fake agents, so they need no AWS account. CI runs them on every push.

## Recording tips

- Prop the phone so it sees the pan **and** her hands. The video-cue agent can only describe what is in frame.
- Ask questions out loud: "kitna, dadi?", "kab tak?". Her answers become the best cues.
- Record in MP4 if you can. An iPhone `.mov` can be converted without re-encoding: `ffmpeg -i in.mov -c copy out.mp4`.
- Transcribe takes roughly as long as the video, so test with a 3–5 minute clip first.

## Settings

| Setting | Where | Default | What it does |
|---|---|---|---|
| `ModelId` | deploy parameter | Strands default | Bedrock model or inference profile for both agents |
| `LanguageMode` | deploy parameter | `hi-IN` | `hi-IN`, `en-IN`, or `auto` (detects Hindi and English in one recording) |
| `AllowedOrigin` | deploy parameter | `*` | Who may call the API and upload to the bucket |
| `MAX_CUE_STEPS` | Lambda env | `8` | Most vague steps the vision agent reads per recipe |

## Cost

For a 10-minute video: Transcribe bills per second of audio, plus one Bedrock call for the recipe and one per vague step (up to 8). Each "Does mine look right?" photo is one more Bedrock call. Lambda, S3 and API Gateway usage stays tiny at hackathon scale. Delete everything with `sam delete` when you're done (empty the bucket first).

## What's next

- Sign-in with Amazon Cognito so families keep private recipe books.
- Export a recipe card to PDF.
- Speaker naming ("Dadi" vs "me") instead of `spk_0`.
- Feed the family's notes back to the recipe agent, so the next version starts from them.

## License

MIT
