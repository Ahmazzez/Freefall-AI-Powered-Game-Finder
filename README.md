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

- **It has to prove every catch.** Small models invent things. So the model copies the exact words
  that show a catch, and the code drops any quote that isn't in the listing or doesn't fit.
- **It can add a catch, never remove one** the rules found.
- **One offer per request**, so one listing can't influence another.
- **Prices, discounts and dates never come from the AI.**
- **If it's down,** the rules carry on alone and nobody sees an error.

### Accuracy

48 invented offers with the right answers are in `ai/labelled-offers.js`. Half were used while
improving the rules and the AI's instructions. The other half were written before the AI's
current instructions were first run, and were only used for scoring.

| Fully right | Practice (24) | Fair test (24) | Catches invented on the fair test |
| --- | --- | --- | --- |
| Rules only | 18 | 11 | 0 |
| **Rules and AI** (Gemma 4 E4B) | **24** | **15** | **0** |

"Fully right" needs the type, the time limit and every requirement to match. Looking only at what
you need first, the fair test score went from 15 to 20 of 24.

What it took to get there:

1. Asking small models for the answer directly made results **worse** than the rules alone: 15 of
   24 or lower on practice, against 18. They read "claim by Friday" as "stops working on Friday".
2. Asking for proof, and checking it, removed the invented catches.
3. Three models were compared. Gemma 4 E4B scored best on the fair test without inventing
   anything. Gemma 4 E2B is twice as fast but invented 2 catches.

This is a small test on made-up listings, and the fair half has been scored twice, so treat it as
a guide. The **compare models** job reruns it.

### No keys, no bills

The AI is a small open model that runs on GitHub's own free machines, inside the scheduled job in
`.github/workflows/read-offers.yml`. There is no key, no account and nothing to pay. People who
install Freefall set up nothing.

To run your own copy, fork the repo, change `ANSWERS_URL` in `extension/lib/answers.js` and the
matching line in `extension/manifest.json`, and turn on Actions for the fork. GitHub pauses
scheduled jobs in public repos after 60 days without activity, and one click on the Actions page
turns them back on.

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

The full version is in [PRIVACY.md](PRIVACY.md). CheapShark and GamerPower may earn a commission
from links you open. Freefall earns nothing.

## Known limits

- Prices are in US dollars and may differ in your country.
- It opens the offer but doesn't claim it for you.
- Sales show the best matches, not every game on sale.
- Fine print is read in English only.

## Credits

Typefaces: Unbounded and Onest, both under the SIL Open Font License (`extension/fonts`).
