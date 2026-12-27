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
