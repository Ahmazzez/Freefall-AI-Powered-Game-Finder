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

Fixed rules read every offer first. Then, if you turn it on, the model built into Chrome
(Gemini Nano) reads the same text. It runs on your computer, so there is no key, no server and
no cost, and nothing is sent anywhere.

- It must answer in a fixed format, and anything else is thrown away.
- It can add a catch, but it can't remove one the rules found.
- It reads each offer in a fresh session, so one listing can't influence another.
- Prices, discounts and dates never come from the AI.

Not every computer can run it. See Chrome's
[requirements](https://developer.chrome.com/docs/ai/prompt-api). Everything else works without it.

### Accuracy so far

`extension/lib/labelled-offers.js` has 24 invented offers with the right answers. Both the offers
and the rules were written for this project, so treat this as a starting point.

| | Fully right |
| --- | --- |
| Rules only | 18 of 24 |
| Rules and AI | not measured yet |

To measure the AI, open **Settings**, then **AI setup and accuracy test**.

### Setting it up

Press **Set up AI** in Freefall. Chrome downloads the model once. It's several GB, and Chrome can
go quiet for minutes before and after the download, so the setup page shows the time passed and
what to try if nothing moves. It runs in its own tab because closing a popup stops its work.

## Where the data comes from

| Source | Used for | Terms followed |
| --- | --- | --- |
| [GamerPower API](https://www.gamerpower.com/api-read) | Free offers from all stores | Links back to GamerPower |
| Epic Games Store | Exact end times, next free game | Undocumented, so it may change |
| [CheapShark API](https://apidocs.cheapshark.com/) | Sales | Uses CheapShark links, and only runs while you're looking |

CheapShark lists sales by discount, and hundreds can sit above the chosen range. Freefall finds
the start of the range by halving, which takes about 6 requests, then adds popular games from
the rest of the range. That is 11 requests at most, kept for an hour.

## Privacy

No accounts, no tracking and no server. Settings stay in your browser. The extension can only
contact the three services above.

## Known limits

- Prices are in US dollars and may differ in your country.
- It opens the offer but doesn't claim it for you.
- Sales show the best matches, not every game on sale.
- Fine print is read in English only.

## Credits

Typefaces: Unbounded and Onest, both under the SIL Open Font License (`extension/fonts`).
