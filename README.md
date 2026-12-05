# Gurugram Story Maker

**Fully automatic, every ~2 hours:** checks 700+ news sources with the Real-Estate-News filters. Each new positive Gurugram real estate story that has a real news photo is turned into a Property Master story and sent to **Telegram**. Free, runs on GitHub. No computer, and no person, needs to be on.

### What arrives on Telegram (per story)
1. **Forward-ready post**: story image + caption with headline, a few lines, **📰 Read full news 👉 link**, news credit. Forward it to the WhatsApp group as it is (Telegram: long-press, Forward or Share, WhatsApp).
2. **HD image file**: full quality, for Instagram stories / WhatsApp status.
3. **📋 Copy & paste caption** (about 1–2 minutes later): plain text with the link. Pasted on its own in WhatsApp/LinkedIn/Telegram, the link shows a **preview card** (photo, headline, Property Master logo). Tapping it opens the **original news article**.

### Links
- **Share link** (`/go/<id>/`): preview card, then opens the source article instantly. Use this in captions.
- **Story page** (`/n/<id>/`): Property Master page with the news, *Read the full article* button and social icons. The QR code on the image opens this.
- **All news**: https://propertymaster.org (until the DNS is live: https://mayankchauhan0208.github.io/gurugram-story-maker/)

### How it keeps running
GitHub's own schedule skipped this repo, so each run **starts the next run itself** about 2 hours later (`next-run` job). Only the newest run continues the chain, so manual runs never create duplicates. A tiny daily commit keeps GitHub from pausing the repo.
To restart it manually: **Actions → Gurugram Stories → Run workflow**.

## Output

For every story you get:

- `01-headline.png`: the story image. It has a **News credit** box with the original source name and publish date, a "Tap the link to read the full news" line with empty space under it for the link sticker, and your social icons at the bottom.
- `01-headline.txt`: a caption with the source credit, the full article link, your social page links and hashtags.

Links in images can't be tapped. When posting:
- **Instagram story:** add a **Link sticker** with the article link from the `.txt` file and place it on top of the red **Read more** button.
- **WhatsApp status:** paste the link from the `.txt` file as the status caption. It becomes tappable.
- `report.json`: what was kept and why the other articles were rejected

## GitHub setup

1. Create a new **private** repo (e.g. `gurugram-story-maker`) and upload these files.
2. The Property Master logo is already in `assets/logo.png`. In `config/brand.json`, replace the placeholder `socials` URLs (Instagram, Facebook, YouTube, website, WhatsApp) with your real page links. The image shows only the icons, and the caption holds the clickable links. Delete any entry you don't want.
3. Go to **Actions** and enable workflows. Runs every day at 07:47 IST. Run it any time from **Actions → Gurugram Stories → Run workflow**.
4. Download the images from the run page under **Artifacts → gurugram-stories-N** (a zip).

## Story format

Set `"template"` in `config/brand.json` to choose one of 10 layouts: 1 Clean Card, 2 Full Photo, 3 Breaking News, 4 Dark Premium, 5 Newspaper, 6 Diagonal Split, 7 Highlight, 8 Minimal, 9 Bold Red, 10 Magazine Cover, 11 Light Blend, 12 Light Blend Centered, 13 Light Blend Ribbon, 14 Light Blend Edition (default). Run `npm run formats` to preview them all. For format 14, `"headerStyle"` picks the header: 1 Clean, 2 Accent line, 3 Red top bar, 4 Split, 5 Watermark, 6 Red ribbon, 7 Glass on photo.

## Settings (`config/settings.json`)

| Setting | Meaning |
|---|---|
| `lookbackDays` | How many days of news to consider (default 3) |
| `maxStoriesPerRun` | Max stories per run (default 6) |
| `minPositiveScore` | Raise to 3 for only very strong good news |
| `sourceMode` | `all` (default: every source from Real-Estate-News, same as the news pusher) or `curated` (13 fast sources) |
| `sources` | The curated source list |

Words for the good-news check are in `src/positive.mjs` (`CATEGORIES` and `BAD_WORDS`).

## Run on a computer

```bash
git clone https://github.com/mayankchauhan0208/Real-Estate-News engine
(cd engine && npm ci)
npm install && npx playwright install chromium
npm run sample     # preview the design with sample text
npm run stories    # real run
```

## Notes

- `useArticleImage` in `brand.json` is `true`, so each story uses the news article's own photo, marked "Image: <source>". If a photo is missing, broken or too small, the plain design is used instead. Set it to `false` to turn photos off. News photos belong to the publishers, and a publisher can report them on Instagram even with credit.
- Stories already made are remembered in `state/made-stories.json`, so the same news is not repeated.
