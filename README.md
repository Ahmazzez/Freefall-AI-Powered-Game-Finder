# Freefall

A Chrome extension that finds free PC games on Steam, Epic Games, GOG, itch.io and more, tells
you the catch before you click, and finds sales inside the discount range you choose.

## Try it

**Demo, no install:** `npm run demo`, then open http://localhost:4000/demo/

**In Chrome:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and
choose the `extension` folder. Then pin Freefall from the puzzle piece menu.

Needs Node 22 or newer for the demo and tests. There is nothing to install.

## What it does

- **Free games.** Checked every four hours, and again just after Epic's next free game starts.
- **A number on the icon** for free games you haven't seen yet. It clears when you open Freefall,
  and new games are marked in the list. You can also get an alert.
- **The catch.** "Free" often means you need the base game, reward points, an account on another
  site, or that it stops working in a week. Freefall says so on the card.
- **Sales.** Drag two handles to choose a range, such as 80% to 90% off. Pick your stores, and
  hide games most people didn't like.

## How the AI is used

Fixed rules read every offer first. Then an AI reads the same text for catches the rules miss,
like "only works if you already have the game installed", and adds a genre.

```
every few hours, on GitHub                     in each person's browser
new offers -> the AI reads each one once  ->   one small file of answers -> the catch on the card
```

The first version ran an AI model inside Chrome. That meant a download of several GB for every
person, to read the same hundred short listings. Reading each offer once and sharing the answer
needs no download, no key and no particular computer.

- **Safe to be wrong.** Answers must use a fixed list of words, checked by the job and again by
  the extension. A bad answer can mislabel an offer but do nothing worse.
- **It can add a catch, never remove one** the rules found.
- **One offer per request**, so one listing can't influence another.
- **Prices, discounts and dates never come from the AI.**
- **If it's down,** the rules carry on alone and nobody sees an error.

### Accuracy

`ai/labelled-offers.js` has 24 invented offers with the right answers. Both the offers and the
rules were written for this project, so treat this as a starting point.

| | Fully right |
| --- | --- |
| Rules only | 18 of 24 |
| Rules and AI | not measured yet |

### Running your own

1. Fork the repo and change `ANSWERS_URL` in `extension/lib/answers.js`, and the matching line in
   `extension/manifest.json`, to your fork.
2. Get a free key from [Google AI Studio](https://aistudio.google.com/apikey), with no billing
   account. Add it as a secret called `GEMINI_API_KEY`, under **Settings**, **Secrets and
   variables**, **Actions**.
3. Open **Actions**, **read offers**, **Run workflow**. This also runs the accuracy test.

The job uses Gemini 3.5 Flash-Lite, which is free within daily limits. It sends one request every
6.5 seconds and at most 150 per run. If it reaches a limit, it keeps what it has and reads the
rest next time. Google may use free-tier requests to improve its products. Only public listings
are sent, never anything about the people using Freefall. To use Claude instead, add an
`ANTHROPIC_API_KEY` secret and leave out the Gemini one.

GitHub pauses scheduled jobs in public repos after 60 days
without activity, and one click on the Actions page turns them back on.

## Where the data comes from

| Source | Used for | Terms followed |
| --- | --- | --- |
| [GamerPower API](https://www.gamerpower.com/api-read) | Free offers from all stores | Links back to GamerPower |
| Epic Games Store | Exact end times, next free game | Undocumented, so it may change |
| Answers file in this repo | The AI's answers | Holds labels only, not the listings |
| [CheapShark API](https://apidocs.cheapshark.com/) | Sales | Uses CheapShark links, and only runs while you're looking |

CheapShark lists sales by discount, and hundreds can sit above the chosen range. Freefall finds
the start of the range by halving, which takes about 6 requests, then adds popular games from
the rest of the range. That is 11 requests at most, kept for an hour.

## Privacy

No accounts, no tracking and no server. Settings stay in your browser. The extension can only
contact the services above.

## Known limits

- Prices are in US dollars and may differ in your country.
- It opens the offer but doesn't claim it for you.
- Sales show the best matches, not every game on sale.
- Fine print is read in English only.

## Credits

Typefaces: Unbounded and Onest, both under the SIL Open Font License (`extension/fonts`).
