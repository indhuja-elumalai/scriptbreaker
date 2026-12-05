# ScriptBreaker

**Know the scammer's next line before they say it.**

Built for PromptWars × Quad Bengaluru, *Fraud Shield: Fighting AI-Powered Scams*.

> Work in progress. Sections below get filled in as we build.

## The insight
<!-- Victims mid-hook don't think it's a scam, so checkers don't get used. Scams run a fixed script; predicting the next line breaks the spell. -->

## How it works
<!-- 5-stage script tracker, next-move prediction, Gemini structured output -->

## Results (measured)
<!-- metrics.json: detection, false positives on legit calls, lead time in turns -->

## Run locally
```bash
pip install -r requirements.txt
cp .env.example .env   # add GEMINI_API_KEY
uvicorn app.main:app --reload
```

## Deploy (Cloud Run)
```bash
gcloud run deploy scriptbreaker --source . --region asia-south1 --allow-unauthenticated
```

## Limitations
<!-- datasets mostly synthetic + English; not a replacement for 1930 -->
