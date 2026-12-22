# Say Hi First

A warm, visual-novel browser dating sim built for a 6-hour hackathon.

> **The Real Problem:** *“I get nervous talking to new people while my confident friend makes it look easy.”*

You compete against **Rohan** (your confident, AI-controlled best friend) over **15 rounds** across campus to connect with five adult college students: **Ananya**, **Riya**, **Meera**, **Kavya**, and **Sana**.

No database. No login. Zero build step. One Vercel serverless function (`api/rival.js`).

---

## Quick Start (Local)

You can run the static frontend with any HTTP server (the rival automatically uses the built-in smart fallback when `/api/rival` isn't available):

```bash
# Option 1: Vercel CLI (also runs api/rival.js locally)
npx vercel dev

# Option 2: Python (frontend + fallback rival)
python -m http.server 8000
```

Then open `http://localhost:3000` (Vercel CLI) or `http://localhost:8000` (Python).

---

## Environment Variables

Copy `.env.example` to `.env` for local Vercel development (`.env` is gitignored — never commit real keys):

```env
AI_API_KEY=your_api_key_here
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```

Any **OpenAI-compatible** chat completions endpoint works (OpenAI, Groq, OpenRouter, Together, local gateways, etc.).

---

## Deploy to Render (Recommended — Zero Build, Full AI Rival)

1. Push this repository to GitHub (confirm `.env` is **not** committed — it's listed in `.gitignore`).
2. Go to [Render](https://render.com/) → **New +** → **Web Service** (or **Blueprint** to auto-read `render.yaml`).
3. Connect your GitHub repository with these settings:
   - **Runtime:** `Node`
   - **Build Command:** *(leave empty — zero dependencies!)*
   - **Start Command:** `node server.js`
   - **Health Check Path:** `/healthz`
4. In **Environment Variables**, add:
   - `AI_API_KEY`
   - `AI_BASE_URL`
   - `AI_MODEL`
5. Click **Create Web Service**. `server.js` serves the static app, `/models/*.vrm`, `/assets/bg/*`, and routes `POST /api/rival` directly to `api/rival.js`.

---

## Deploy to Vercel

1. Push this repo to GitHub (confirm `.env` is **not** committed).
2. Import the repository in [Vercel](https://vercel.com/).
3. In **Project Settings → Environment Variables**, add:
   - `AI_API_KEY`
   - `AI_BASE_URL`
   - `AI_MODEL`
4. Click **Deploy**. Vercel serves the static files and runs `api/rival.js` at `/api/rival`.

---

## Characters (All Adult College Students)

| Character | Archetype | Likes | Dislikes |
| --- | --- | --- | --- |
| **Ananya** 📚 | Bookworm | Patience & thoughtful questions | Showing off |
| **Riya** 🏃‍♀️ | Athlete | Energy & honesty | Excuses |
| **Meera** 🎨 | Artist | Curiosity & originality | Generic compliments |
| **Kavya** 💻 | Coder | Humor & genuine interest | Pretending to know things |
| **Sana** 🌸 | Social Butterfly | Confidence & kindness | Gossip |

---

## Game Rules

- **15 rounds.** Each round, you take one action, then Rohan takes one.
- Separate affection scores (`0–100`) per girl for both competitors, starting at **30**.
- Pick a girl, then 1 of 3 shuffled replies: **Great `+18`**, **Okay `+8`**, **Bad `−10`**.
- Interacting with a girl lowers the other competitor's affection with her by **4**.
- At **80+**, an **Ask out** action appears. It uses the turn and locks her as that competitor's girlfriend.
- **Most girlfriends after 15 rounds wins.** Tie-breaker: total affection.
- **Moods:** `0–39` Cold, `40–79` Friendly, `80–100` Crush. If Rohan leads by **15+**, she mentions him.
- **Nervous meter:** Rises on bad replies and drops on great ones. When high (`60+`), the great line hides behind a free **Take a breath** button.
- **Content:** 45 unique situations (5 girls × 3 moods × 3 situations), never repeating until all 3 in that mood are used.

---

## How `api/rival.js` Works

- Receives the round number, both affection scores, available girls with traits, and **3 unlabeled** dialogue options per girl.
- Prompts the AI as a confident, competitive friend to return only JSON:
  ```json
  {"girlId": "ananya", "choice": 0, "taunt": "One short playful line"}
  ```
- Strictly validates the response and enforces a **5-second timeout**.
- If Rohan already has `80+` with an available girl, he asks her out **without calling the AI**.
- On missing API key, timeout, error, or invalid JSON, the game uses the rule-based fallback:
  - **70%** Rohan's best available girl, **30%** your best available girl.
  - **45%** Great, **40%** Okay, **15%** Bad.

---

## Project Structure

```text
├── index.html          # 4 screens: Start, Main, Conversation, End
├── styles.css          # Warm visual-novel UI, CSS/emoji avatars, transitions
├── js/
│   ├── data/
│   │   ├── girls.js    # Character metadata, colors, ask-out & rival-ahead lines
│   │   └── scenes.js   # 45 unique scenes (135 choices + 135 replies)
│   ├── scene3d.js      # Single Three.js + three-vrm renderer/scene & raycasting
│   ├── game.js         # Rules engine, mood/nerves/scene picker, fallback AI
│   └── app.js          # DOM rendering, 3D integration, rival turn flow
├── models/             # VRM 3D character models + LICENSE.md
├── api/
│   └── rival.js        # Vercel serverless function (OpenAI-compatible)
├── .env.example        # Environment variable template
├── .gitignore          # Excludes .env and local files
├── vercel.json         # Vercel function config
└── README.md
```

---

## 3D Characters

- Built **zero-build** using an `<script type="importmap">` with pinned CDN versions:
  - `three@0.186.0`
  - `@pixiv/three-vrm@3.6.1`
- Uses **one WebGL renderer and one scene** shared between the campus lineup (all 5 girls + **You** and **Rohan** labeled in front) and the conversation screen portrait.
- Automatically lowers arms from the T-pose, adds gentle idle sway, highlights hovered/tapped girls with a glowing ring + scale-up, and adapts camera framing from **380px** mobile width up to desktop.
- Shows a loading bar and falls back cleanly to the classic 2D cards if WebGL or a model fails to load.

---

## 3D Model Credits & License

The VRM character models in `/models` (`ananya.vrm`, `riya.vrm`, `meera.vrm`, `kavya.vrm`, `sana.vrm`, `player.vrm`, `rohan.vrm`) are distributed under the **MIT License** included in [models/LICENSE.md](models/LICENSE.md):

```text
MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

