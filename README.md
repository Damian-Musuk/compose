# Compose

Write songs for [songs.damian-mus.uk](https://songs.damian-mus.uk): title, bpm and key, sections and bar
counts, chords, melody and lyrics per bar, drum patterns, then publish straight into the songs repo.
The plan is in the "Compose webapp plan" doc.

Live at: https://compose.damian-mus.uk (once the Worker is set up, below).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
```

## Signing in

The password is a GitHub token that can write to `Damian-Musuk/songs`. Make a fine-grained token at
GitHub → Settings → Developer settings → Fine-grained tokens, with access to only the **songs** repository and
**Contents: Read and write**. Paste it on the sign-in screen; it is kept on that device only (localStorage) and is
never stored by the server. The app reads and will write songs with it, and the Worker checks it with GitHub
before any `/api` call.

## What's here so far

- Sign in with the token.
- All songs in the songs repo, with which have timed lyrics, chords, or compose structure.
- A song's sections, read from its `lyrics.lrc`, flagging any too long for one screen in the songs Screen view.
- Starting a new song from a title (makes the folder name, and checks it isn't taken).

## Hosting (Cloudflare)

One-time setup, in the same Cloudflare account as the songs Worker and the `songs-media` bucket:

1. Workers & Pages → Create → Import a repository → `Damian-Musuk/compose`. Build command `npm run build`,
   deploy command `npx wrangler deploy`. Every push to `main` then deploys.
2. The Worker attaches `compose.damian-mus.uk` itself (`routes` in `wrangler.jsonc`) and binds the
   `songs-media` bucket as `MEDIA`, which publish will use to upload drums, bass and mix.
