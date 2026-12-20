<div align="center">

# Andaaz Se

### *Dadi never measured. Now you don't have to guess.*

Record someone you love cooking and talking. Andaaz Se turns their running Hindi commentary **and the video** into a recipe a first-timer can follow. It keeps their words and their cues, and it explains every *"thoda sa"* and *"bas itna"* by showing the moment it happened.

[![Live demo](https://img.shields.io/badge/Live_demo-andaaz--se-9c5b3b?style=for-the-badge)](https://andaaz-se-yexkm8.amplify.app)
[![Sample recipe](https://img.shields.io/badge/Sample_recipe-Gajar_ka_Halwa-b8955a?style=for-the-badge)](https://andaaz-se-yexkm8.amplify.app/#/demo)

![Amazon Transcribe](https://img.shields.io/badge/Amazon_Transcribe-Hindi_speech-232F3E?logo=amazonwebservices&logoColor=white)
![Strands Agents](https://img.shields.io/badge/Strands_Agents-recipe_%2B_vision-5c7a5f)
![Amazon S3](https://img.shields.io/badge/Amazon_S3-media_%2B_recipes-569A31?logo=amazons3&logoColor=white)
![AWS Lambda](https://img.shields.io/badge/AWS_Lambda-6_functions-FF9900?logo=awslambda&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![No framework](https://img.shields.io/badge/Frontend-plain_JS,_no_build-1d1b18)

<img src="docs/intro.gif" alt="The 3D intro: thousands of spice particles swirl as a galaxy, write बस इतना and कितना?, become a pulsing sound ring and a kadhai with rising steam, then form the Andaaz Se logo" width="760">

*The 3D intro. About 3,000 grains of "spice" in real 3D: they swirl as a galaxy, write **बस इतना** in Hindi, ask **कितना?**, become a sound ring that listens and a kadhai with rising steam, and end as the logo, which you can push around with your cursor. It plays whenever the link is opened, and at [`#/intro`](https://andaaz-se-yexkm8.amplify.app/#/intro). Hand-written canvas, no libraries, 60 fps.*

</div>

---

## The problem

Every family has a recipe that was never written down. Ask how much ghee and you hear **"bas itna"** with a gesture. Ask how long and you hear **"jab tak tel na chhode"**. A plain transcript keeps the words and loses the meaning, because the meaning is in her hands and her pan.

Andaaz Se is built around that gap. It **never invents a measurement**. When a step depends on a gesture, it flags the step, keeps her exact words, and looks at the video to describe what she actually did.

## What it does

| | |
|---|---|
| 🎙️ **Listens** | Amazon Transcribe turns Hindi or Hinglish commentary into word-level timed text, with speaker labels. |
| ✍️ **Writes** | A Strands agent writes clear steps, keeps her quotes and sensory cues ("carrots should look glossy"), and flags every vague moment. |
| 👀 **Watches** | For each vague step the browser grabs frames from that moment, and a vision agent describes what "itna" looked like: *"about 3 heaped tablespoons of ghee"*. |
| ❓ **Asks** | What still can't be known becomes a list: *"Ask Dadi next time: which katori?"* |

<p align="center">
  <img src="docs/recipe.jpg" alt="A recipe page with ingredients, a step timeline, Dadi's quote and what was seen in the video" width="49%">
  <img src="docs/recipe-dark.jpg" alt="The same recipe page in dark mode" width="49%">
</p>

## Features

### Turning a recording into a recipe
- **Every step points back to the video.** Steps carry `start_sec`/`end_sec` from the transcript. Tap **▶ 0:19** to jump there.
- **Vague steps are flagged, not guessed.** Marked **ANDAAZ SE**, with her words kept.
- **Seen in the video.** A second Strands agent (vision) reads frames from each vague step.
- **Andaaz meter.** Each recipe shows how much of it was never measured out loud ("50% of this recipe: 4 of 6 ingredients, 3 of 8 steps").
- **Real errors, not endless spinners.** A failed Transcribe job is caught by an EventBridge rule and shown in the app.

### The Andaaz Decoder (`#/decoder`)
<img src="docs/decoder.jpg" alt="The Andaaz Decoder page decoding a pasted sentence" width="100%">

- **16 kitchen phrases** (*chutki bhar, mutthi bhar, ek katori, sunhera hone tak, tel chhodne tak, dheemi aanch*…) with what they usually mean and the cue to look for.
- **Decode a sentence:** paste what she said and see every phrase explained.
- **Hints on the recipe itself:** *"ek katori": about 150 to 200 ml*, right under the ingredient.
- They are labelled as rough guides, because every cook's andaaz is different. That's why the app also reads the video.

### Cooking from it
<img src="docs/cook-mode.jpg" alt="Cook mode in dark theme: one large step at a time with timers" width="100%">

- **Cook mode:** one big step at a time, readable from the stove, with the screen kept on.
- **Watch** plays just that step's moment of the video, then stops.
- **Timers** start at the low end ("10-15 min" rings at 10) and say *check now* with her cue. Several can run at once.
- **Does mine look right?** Photograph your pan and a vision agent compares it with her frames: looks right, not yet, or gone past. The photo isn't stored.
- **Live pan reader.** Point the camera at your pan and it compares colour, shine and texture with her frames, on your phone, with nothing uploaded. Tell it "not yet", "looks right" or "gone past" and it learns your kitchen.
- **The AI learns from corrections.** After an AI check, say what the pan really was. The next check of that step reads those corrections.
- **Voice control** (off by default): "aage", "peeche", "phir se", "timer", or the English words.
- **Picks up where you left off**, timers included, for 12 hours.
- **Tick off ingredients** and **mark steps done**, with a live progress bar. Both are remembered per recipe.
- **Copy shopping list** copies only the ingredients you haven't ticked.
- **Scale ½× / 2× / 3×.** Numbers scale ("1 kg" → "2 kg"). Vague amounts stay honest ("2× bas itna").
- **Your andaaz:** note what worked for you on each vague step, and save Dadi's answers to open questions. Her words are never overwritten.
- **Share** through WhatsApp or the share sheet, and **print** a clean recipe card.
- **✦ Share as image.** One tap turns the recipe into a 1080 × 1350 picture card (title in Hindi and English, ingredients with every *andaaz* highlighted, her quote, and the andaaz meter), made in the browser and ready for the family WhatsApp group.

<p align="center"><img src="docs/share-card.jpg" alt="A recipe turned into a picture card for sharing" width="380"></p>

- **My shopping list (`#/list`).** Collect ingredients from several recipes, tick them off in the shop, and share what's left. Amounts sit side by side and are never added up.
- **Cooking diary.** After cooking, note how it turned out and what to change. Cook mode reminds you next time.

### Recording in the app (`#/record`)
- **Questions to ask while they cook**, in Hinglish and English: *"Kitna daala? Haath mein dikhao."*
- **Warns you while you can still fix it** if the phone can barely hear the cook or the picture is too dark.
- **Pause and carry on** during long waits. Nothing is uploaded until you press *Make the recipe*, and you can save a copy.

### The landing page (`#/welcome`)
- **Where the intro ends.** Drag between what she said and what you get, tap vague phrases to decode them, watch the eye judge a roasting pan, and try a timer that says "check now". All of it runs for real in the browser.

### The Vision Lab (`#/vision`)
- **Teach a computer what "ready" looks like.** Roast a drawn pan of besan with a slider, label a few examples, and watch it classify the rest.
- **See what it sees:** colour, shine and texture maps, and the main colours in the pan. Works on your own photos too.
- It's plain computer vision in the browser (`vision.js`): CIELAB colour, k-means palette and distance-weighted nearest neighbours. No model download, no upload, no AI cost.

### Learning to cook by andaaz (`#/learn`)
<img src="docs/learn.jpg" alt="Learn page with practice recipes" width="100%">

- **8 practice recipes**, from masala chai to besan ladoo. Each one teaches one cue: catching milk as it rises, roasting by smell.
- **Search by ingredient**, track what you've cooked, and **take the cue quiz**.

### Look and feel
- **3D particle intro** (above), with a cursor you can push the spices with.
- **⌘K / Ctrl+K command palette.** Jump to any page, practice recipe or kitchen phrase, or flip the theme, from anywhere. `/` opens it too.
- **3D tilt** on cards and **magnetic buttons** that lean toward your pointer.
- A calm, warm-neutral design with **light and dark themes** (remembered, and following your system setting).
- **Smooth page transitions**, cards that reveal on scroll, count-up numbers, a scrolling phrase strip, and a moving spice background tuned to the open recipe. It pauses behind the intro and cook mode so the phone stays cool.
- **Respects "reduce motion"**, works on phones, and works with the keyboard.
- **Plain JavaScript, no framework, no build step.** Model text is always inserted as text, never as HTML.

<p align="center"><img src="docs/palette.jpg" alt="The command palette searching for chai" width="100%"></p>

## How it works

```mermaid
flowchart LR
    U([📱 Browser]) -- "POST /uploads" --> API[API Lambda]
    API -- presigned URL --> U
    U -- "PUT video" --> S3[(Amazon S3)]
    S3 -- "S3 event: uploads/" --> ST[StartTranscription λ]
    ST --> TR[[Amazon Transcribe<br/>hi-IN · speaker labels]]
    TR -- "transcripts/{id}.json" --> S3
    TR -. "job failed (EventBridge)" .-> TF[TranscriptionFailed λ]
    S3 -- "S3 event: transcripts/" --> WR[WriteRecipe λ<br/>Strands recipe agent]
    WR -- "recipes/{id}.json" --> S3
    U -- "polls GET /recipes/{id}" --> API
    U -- "frames for vague steps" --> S3
    S3 -- "S3 event: frames/ready.json" --> VC[ReadVideoCues λ<br/>Strands vision agent]
    VC -- "Seen in the video" --> S3
    U -- "pan photo" --> CP[CheckPan λ<br/>Strands vision agent]
```

### The hard part: lining up what she *says* with what she *does*

1. **Every word has a timestamp.** Transcribe returns word-level times, which we group into short segments by sentence, pause and speaker.
2. **Every step is anchored to the video.** The recipe agent must take `start_sec`/`end_sec` from those segments. It can't make up times.
3. **Structured output, not free text.** The agent returns a validated `Recipe` (pydantic) through Strands `structured_output_model`, so the frontend never parses prose.
4. **Vague means vague.** Words like *itna, aise, jab aisa ho jaye* mark a step `vague`, and the agent is told never to turn them into numbers.
5. **The video fills the gap.** The browser captures 3 frames around each vague step, and a vision agent writes `cue_from_video`.
6. **What's still unknown becomes a question** for next time.

### AWS services used

| Service | Used for |
|---|---|
| **Amazon Transcribe** | Hindi (`hi-IN`) or auto-detected speech-to-text with word timings and speaker labels |
| **Strands Agents** | Recipe agent (structured output) and two vision agents (video cues, pan check) |
| **Amazon S3** | Videos, transcripts, frames, recipes, notes. S3 events drive the whole pipeline |
| **AWS Lambda + API Gateway (HTTP API)** | 6 functions, deployed with AWS SAM |
| **Amazon EventBridge** | Catches failed Transcribe jobs |
| **AWS Amplify Hosting** | The static frontend, deployed on every push |
| **GitHub Actions** | Tests on every push, and `sam build` + `sam deploy` to AWS |

The Strands agents run on **Google Gemini** by default (`ModelProvider=gemini`), and switch to **Amazon Bedrock** with one parameter (`ModelProvider=bedrock`).

## Repository layout

```
template.yaml              AWS SAM: bucket, HTTP API, 6 Lambda functions, EventBridge rule
amplify.jsonc              Amplify Hosting build settings for frontend/
.github/workflows/         ci.yml (tests) · deploy.yml (sam build + deploy)
backend/andaaz/
  config.py                settings from environment variables
  transcript.py            Transcribe JSON → timed segments
  recipe.py                recipe schema + Strands recipe agent (Gemini or Bedrock)
  cues.py                  Strands vision agents: vague steps, and checking your pan
  transcribe.py            start/check Transcribe jobs
  storage.py               S3 layout, status, presigned URLs
  pipeline.py              the agent stages (shared by Lambda and CLI)
  handlers.py              Lambda entry points
  cli.py                   run everything from your laptop
backend/tests/             pytest (fake S3 via moto, fake agents; no AWS needed)
frontend/
  index.html · style.css   page shell and design system (light + dark)
  app.js                   router, upload, polling, recipe view
  intro.js · landing.js    the 3D particle intro · the landing page it leads to
  palette.js · card.js     Ctrl+K command palette · share a recipe as an image
  decoder.js               the Andaaz Decoder
  ui.js                    theme, motion, ingredient ticks, step tracker, andaaz meter
  cook.js                  cook mode, timers, voice
  vision.js · lab.js       on-device computer vision that learns by example · the Vision Lab
  check.js · notes.js      does mine look right? (live and AI) · your andaaz
  scale.js · share.js      servings · sharing
  record.js                recording in the app, with questions to ask
  list.js · diary.js       shopping list · how it turned out
  learn.js · library.js    practice recipes and quiz
  backdrop.js              moving spice background
samples/                   sample Hindi transcript + the recipe it produces (demo mode)
docs/                      screenshots and the intro GIF used in this README
```

## Run it yourself

### 0. What you need
- An AWS account, the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) (`aws configure`) and the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- Python 3.14
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey), or Bedrock model access if you use `ModelProvider=bedrock`

### 1. Try the frontend with no backend
```bash
python -m http.server 8080 -d frontend
# open http://localhost:8080/#/demo
```

### 2. Deploy the backend
**With GitHub Actions (recommended, needed on Windows):** add the repository secrets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `GEMINI_API_KEY`. Every push to `main` then runs `sam build` and `sam deploy` on Linux and prints the stack outputs.

**From your machine (Linux or macOS):**
```bash
sam build
sam deploy --guided --parameter-overrides GeminiApiKey=YOUR_KEY
#   Stack name: andaaz-se   Region: us-east-1
#   LanguageMode: hi-IN (or "auto" for heavy Hindi/English switching)
#   AllowedOrigin: *  (tighten to your site URL later)
```
Copy the `ApiUrl` output into `frontend/config.js`:
```js
window.ANDAAZ_API = "https://abc123.execute-api.us-east-1.amazonaws.com";
```

### 3. Host the frontend
Connect this repo in **AWS Amplify Hosting** and set the app root to `frontend`. `amplify.jsonc` already has the build settings (`npm run build` → `dist`). Amplify redeploys on every push.

### 4. Command line (no web app)
```bash
cd backend && pip install -r requirements.txt
export AWS_REGION=us-east-1 GEMINI_API_KEY=YOUR_KEY

# Only the recipe agent, on the bundled sample transcript:
python -m andaaz.cli --transcript ../samples/transcript_halwa.json --dish "gajar ka halwa" --cook Dadi

# Full run on your own video (uploads, runs Transcribe, then the agents):
python -m andaaz.cli dadi.mp4 --bucket <MediaBucketName> --dish "gajar ka halwa" --cook Dadi --frames
```
`--frames` needs `ffmpeg` and runs the video-cue agent on the vague steps.

### 5. Tests
```bash
pip install -r backend/requirements-dev.txt
python -m pytest backend/tests -q
```
The tests use a fake S3 and fake agents, so they need no AWS account. CI runs them on every push.

## Honest limits
- **No sign-in yet.** Anyone with a recipe link can open it and its video, and anyone with the API URL can read or change notes.
- **Decoder ranges are typical, not exact.** They're there to help you start, and the video is the real answer.
- **The pan check never judges food safety.** The live reader sees colour and texture only, and lighting affects it.
- **Voice control** uses the browser's speech recognition, which may send audio to the browser vendor.

---

<div align="center">

Built for **Winter Hacks** with Amazon Transcribe, Strands Agents and Amazon S3.

*For every dadi, nani and mummy whose recipes live in their hands.*

</div>
