# Sons of Vikskull (SoV Games)

Small, handmade 2D games for the browser.

## Running it

```
npm install
npm run dev
```

This serves the site at http://localhost:5173 and reloads the page whenever a file changes.
`npm run build` writes a deployable copy to `dist/`. When you add a game, add its page to `vite.config.js` too.

## Pages

| Address | File | What it is |
| --- | --- | --- |
| `/` | `index.html` | Home: featured carousel, games, news, legacy games |
| `/games/` | `games/index.html` | Every game, filterable by side-on or from above |
| `/games/<id>/` | `game.html` | One game's page: about, features, screenshots, controls |
| `/play/<id>/` | `play/<id>/index.html` | The game itself |
| `/news/`, `/news/<id>/` | `news/index.html`, `post.html` | The devlog |
| `/about/` | `about/index.html` | The studio |

`game.html` and `post.html` are templates: the dev server answers `/games/<id>/` and
`/news/<id>/` with them, and `npm run build` writes a real folder for every game and post,
so the built site works on any static host with no server rules. `404.html` is the not-found page.
Links are root-relative (`/games/`), so the site expects to be served from the root of a domain.

All pages except the games themselves are built by `assets/site.js` from `games.js` and `news.js`.

## Adding a game

1. Put the game in `play/<id>/index.html` and add it to `vite.config.js`.
2. Add one entry to `games.js`. Only `id`, `title` and `view` are required:

```js
{ id: 'my-game', title: 'My Game', view: 'side', blurb: 'One short line.' }
```

`view` is `'side'` for platformers or `'above'` for top-down. For a full game page also give
`status`, `genre`, `tagline`, `art` (wide banner), `thumb` (card picture), `shots`, `about`,
`features` and `controls`; see the Sprig entry for the shape. Picture paths start with `/`.

The game then appears on the home page, the games page, its own page and the footer.

The "Legacy games" link in the menu, footer and home page goes to the parent studio, Vikskull Games, on
https://vikskullgames.itch.io/ (set as `ITCH` at the top of `assets/site.js`).

## Adding a news post

Add an entry to `news.js` with `id`, `title`, `date` (YYYY-MM-DD), `tag`, `image`, `summary`
and `body` (a list of paragraphs). `game` links it to a game's page.

## Files

- `games.js`, `news.js`: the content
- `assets/site.css`, `assets/site.js`: the website (header, footer, pages)
- `assets/art/`: screenshots used on the site
- `assets/fonts/`: Shrikhand, Hanken Grotesk and Barlow Condensed, all under the SIL Open Font License
- `play/sprig/`: the first game

## Sprig's sound

- **Music** is made live in the browser by `play/sprig/audio.js`: no music files. It grows as you climb,
  plays backwards while you rewind, and turns dark in the ending. Sound effects are made there too.
- **The narrator** is made with [Chatterbox](https://github.com/resemble-ai/chatterbox) (MIT licence),
  on this computer, in the voice of a 10 to 15 second recording. The voice files are in
  `play/sprig/audio/vo/`, listed in `audio/vo.json`.

### Recording the narrator's voice

1. Run `npm run dev` and open http://localhost:5173/tools/voice/record.html
2. Read the passage slowly, with feeling, listen back, and save it as `tools/voice/my-voice.wav`.
   (It's left out of git, so your recording stays on your computer.)

### Making the voice lines

After changing any story line (in `play/sprig/lore.js`, or the opening and ending in `play/sprig/index.html`):

```
cd tools/voice
npm run voice                 # only new or changed lines; about 1.5 minutes a line on this PC
```

More feeling: `npm run voice -- --all --exaggeration=0.7`. Slower and more deliberate: `--cfg=0.2`.

First-time setup on a new computer (needs Python 3.11):

```
cd tools/voice
npm install
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install chatterbox-tts "regex==2024.11.6" "onnx==1.16.2"
```

(The two pinned versions avoid files that Windows Smart App Control blocks because they are too new.)
