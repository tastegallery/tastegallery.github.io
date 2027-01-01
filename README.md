# TasteList

Three non-electronic and three electronic favorites for every week, with covers and 30-second previews.

Live site: https://ckwon25.github.io/TasteList/

## Pick songs

```powershell
npm install
npm run dev
```

Open http://localhost:3000. Picks are saved to `data/weeks.json`.

## Publish them

```powershell
npm run publish-songs
```

This commits `data/weeks.json` and pushes it. GitHub then rebuilds the live site, which is read-only.

Song search, covers and previews come from Apple's iTunes Search API. The layout is adapted from
[Index List Image Gallery](https://21st.dev/@kedhareswer/components/index-list-carousel) by @kedhareswer.
