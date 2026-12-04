# Gurugram Story Maker

**Fully automatic:** every 2 hours it checks today's news, and if there is new positive Gurugram real estate news, it makes Property Master story images and sends them to you on **Telegram**, with the article link and your social links in the caption. Runs free on GitHub Actions (public repo = unlimited free minutes). Your computer does not need to be on.

### One-time Telegram setup (free)
1. In Telegram, open **@BotFather**, send `/newbot`, pick a name (e.g. Property Master Stories). Copy the **token** it gives you.
2. Open your new bot and press **Start** (or send "hi").
3. Open **@userinfobot** and press Start. It shows your **ID** (a number).
4. In this GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**:
   - `TELEGRAM_BOT_TOKEN` = the token
   - `TELEGRAM_CHAT_ID` = your ID

### Email setup (free, optional; works alongside or instead of Telegram)
1. Use a Gmail account with **2-Step Verification** turned on.
2. Go to **myaccount.google.com/apppasswords**, create an App Password named "Story Maker" and copy the 16 letters.
3. Add GitHub secrets: `EMAIL_USER` = the Gmail address, `EMAIL_APP_PASSWORD` = the 16 letters, `EMAIL_TO` = where to receive (optional; defaults to the same address; several separated by commas).

Each hourly run with new stories sends **one email** with all story images attached at full size, plus the headline, a few lines, the news credit and a "Read the full article" button for each.

Every morning this makes ready-to-post **Property Master** story/status images (1080×1920, for Instagram stories and WhatsApp status) from **positive Gurugram real estate news**.

- Uses the **same fetch code and filters** as your `Real-Estate-News` pusher (it checks that repo out as `engine/` on every run, so filter improvements there apply here automatically).
- Adds a stricter **good-news-only** check (`src/positive.mjs`): a story needs clear positive signals (launch, infrastructure, sales, price growth, deals, approvals) and **no** bad-news words (delay, fraud, FIR, demolition, fall, decline…).
- **Never posts anything** to PropertyMaster or Instagram. It only makes images + captions for you to review and post.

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
