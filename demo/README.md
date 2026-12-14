# Demo video

**[▶ Watch the demo (94 s)](https://seo-studio-weld.vercel.app/videos/seo-geo-studio-demo.mp4)** (plays in the browser; the committed file is
[`seo-geo-studio-demo.mp4`](seo-geo-studio-demo.mp4), which GitHub's viewer won't play at this size) · captions are on screen, and also included as a
subtitle (CC) track in the MP4 and as [`seo-geo-studio-demo.srt`](seo-geo-studio-demo.srt).

The video was made by a script, not screen-captured by hand: [`record.ts`](record.ts) builds and starts the app,
drives a real browser through it with Playwright, draws the captions, and encodes the result with ffmpeg.

## What it shows

1. **Page Analyzer:** an SEO score and a GEO score (how likely AI assistants are to quote the page), with fixes.
2. **Quick report:** one link → a full report saved to that site's project.
3. **AI Rewrite:** Claude's title and meta suggestions, each re-scored and fact-checked (invented claims are flagged).
4. **GEO Optimization:** Quick optimize, the answer-first rewrite with its before/after diff, and the schema builder.
5. **Guided demo:** audit → fix → re-score on a sample store, then AI Visibility.
6. **Hands-on tour:** the step-by-step guide for new users.

## How it was made (and how to make it again)

```bash
npx tsx demo/record.ts             # build the app, record, write demo/seo-geo-studio-demo.mp4 + .srt
npx tsx demo/record.ts --no-build  # reuse an existing build made with the same settings
npx tsx demo/record.ts --poster-only  # just remake the README thumbnail (seo-geo-studio-demo.jpg)
```

Needs Node 22, ffmpeg and Playwright's Chromium. The script:

- runs the app locally against a throwaway database (`.data/demo-video/`, git-ignored) with one signed-in demo
  account;
- answers the app's page fetches with [`sample-page.html`](sample-page.html), a fictional store
  (`northpeak.example`), so no real site is contacted;
- points the app's Claude calls at [`fake-claude.mjs`](fake-claude.mjs), which streams pre-written,
  fact-safe answers. **No real API credits are used.** The last caption says so. The app's own scoring,
  fact checks and diffs run for real on those answers;
- fails if the video isn't 60–120 seconds long (the assignment's limit);
- copies the video to `public/videos/` so the live site serves it (GitHub's file viewer won't play it), and
  writes the README thumbnail.

`demo/` is excluded from the app's TypeScript build (`tsconfig.json`) because it's tooling, not app code.
