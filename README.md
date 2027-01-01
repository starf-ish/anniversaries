# Anniversaries

A clean dashboard that shows today's date, time and weather. It also tracks the birthdays and deathdays of ten world leaders:

Donald Trump · Benjamin Netanyahu · Mao Zedong · Xi Jinping · Chiang Kai-shek · Wang Jingwei · Kim Jong Un · Kim Il Sung · Kim Jong Il · Vladimir Putin

- If today is someone's birthday or deathday, it gets the spotlight.
- If not, the page shows the next nearest one with a live countdown.
- A timeline lists every upcoming anniversary in order, with the age or the number of years.
- The weather comes from [Open-Meteo](https://open-meteo.com/) and needs no API key. The page uses your location, or a city you search for.
- Light and dark mode.

## Run locally

It's plain HTML, CSS and JS, so there's no build step. Open `index.html` directly, or serve the folder:

```sh
npx serve .
# or
python -m http.server 8000
```

## Editing the list

Leaders are in [`data.js`](data.js). Add an entry with `born` / `died` as `YYYY-MM-DD` (use `died: null` for living people).
