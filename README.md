# TasteGallery

Six favorite songs for every week, with covers and previews.

Live site: https://ckwon25.github.io/TasteGallery/

## Pick songs

```powershell
npm install
npm run dev
```

Open http://localhost:3000. A new week appears every seven days. "Add new week" adds the next one early.
Paste a SoundCloud link: a track, or an artist, playlist or likes page to browse. Typing filters the pages you have opened.
Picks are saved to `data/weeks.json` and their covers to `public/covers`.

## Publish them

```powershell
npm run publish-songs
```

This commits your picks and their covers, then pushes them. GitHub then rebuilds the live site, which is read-only.

## Friends

Click + at the top and enter a friend's GitHub username to see their weeks. Friends added on
localhost are saved to `data/friends.json` and published with your songs. Friends added on the live
site are kept in that browser only.

Each person needs a TasteGallery of their own:

1. Fork this repo, keeping the name `TasteGallery`.
2. In the fork, open the Actions tab and enable workflows. Under Settings > Pages, set Source to "GitHub Actions".
3. Clone it and run `npm install`.
4. Replace the contents of `data/weeks.json` with `{}` and `data/friends.json` with `[]`.
5. Run `npm run dev`, pick songs, then `npm run publish-songs`.

Songs play through SoundCloud's player. Every song plays the 15 seconds you choose; drag covers to rearrange them. The layout is adapted from
[Index List Image Gallery](https://21st.dev/@kedhareswer/components/index-list-carousel) by @kedhareswer.

## Accounts

With a Supabase project, people can sign up, pick songs and add friends on the site itself, without GitHub.
Until one is connected, the site works as described above.

1. Run `supabase/schema.sql` once in the project's SQL Editor.
2. Under Authentication > Sign In / Providers, turn on Google and turn Email off. Under URL
   Configuration, set the Site URL to the site's address.
3. In this repo, open Settings > Secrets and variables > Actions > Variables. Add `SUPABASE_URL` and
   `SUPABASE_KEY` (the publishable key, never the secret one).
4. Run the Pages workflow again.
