import { defineConfig } from 'vite';
import { resolve, relative, join } from 'node:path';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = import.meta.dirname;
const page = p => resolve(root, p);

// Reads window.GAMES / window.NEWS from the data files.
const data = (file, key) => {
  const window = {};
  runInNewContext(readFileSync(resolve(root, file), 'utf8'), { window });
  return window[key] || [];
};

// Clean addresses: /games/<id>/ and /news/<id>/ are drawn by one template each.
const ROUTES = [
  [/^\/games\/(?!index\.html)([\w-]+)\/?(\?.*)?$/, '/game.html'],
  [/^\/news\/(?!index\.html)([\w-]+)\/?(\?.*)?$/, '/post.html']
];
const rewrite = (req, res, next) => {
  const url = req.url || '';
  // /about -> /about/ so every page has one address
  if (/^\/(games|news|about|play\/[\w-]+)(\?.*)?$/.test(url)) {
    const [p, q = ''] = url.split('?');
    res.statusCode = 301; res.setHeader('Location', p + '/' + (q && '?' + q)); return res.end();
  }
  for (const [re, to] of ROUTES) if (re.test(url)) { req.url = to; return next(); }
  // a page address with no page behind it gets the "Page not found" page, as the built site does
  const p = url.split('?')[0];
  if (!p.startsWith('/@') && !p.startsWith('/node_modules') && !/\.[a-z0-9]+$/i.test(p) && !existsSync(join(root, '.' + p, 'index.html'))) {
    req.url = '/404.html'; res.statusCode = 404;
  }
  next();
};

// The pages load scripts with plain <script src> tags and pick pictures from data,
// so Vite doesn't see them: copy every .js file and assets/art/ into the build as they are.
// Then give every game and post its own folder, so the built site needs no server rules.
const SKIP = new Set(['node_modules', 'dist', '.git', '.claude', 'tools']);
function site() {
  return {
    name: 'sov-site',
    configureServer(server) { server.middlewares.use(rewrite); },
    // The built site has a real folder per page; act like a static host: add the
    // trailing slash, and answer unknown addresses with 404.html.
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const [p, q] = (req.url || '/').split('?');
        if (/\.[a-z0-9]+$/i.test(p)) return next();
        const dir = resolve(root, 'dist', '.' + p);
        if (existsSync(join(dir, 'index.html'))) {
          if (p.endsWith('/')) return next();
          res.statusCode = 301; res.setHeader('Location', p + '/' + (q ? '?' + q : '')); return res.end();
        }
        res.statusCode = 404; res.setHeader('Content-Type', 'text/html');
        res.end(readFileSync(resolve(root, 'dist/404.html')));
      });
    },
    closeBundle() {
      const out = resolve(root, 'dist');
      const walk = dir => {
        for (const name of readdirSync(dir)) {
          if (SKIP.has(name)) continue;
          const full = join(dir, name), rel = relative(root, full);
          if (statSync(full).isDirectory()) walk(full);
          else if (name.endsWith('.js') && rel !== 'vite.config.js') cpSync(full, join(out, rel));
        }
      };
      walk(root);
      cpSync(resolve(root, 'assets/art'), join(out, 'assets/art'), { recursive: true });
      // each game's sound (music is made in code; the narrator's lines are files)
      for (const g of readdirSync(resolve(root, 'play'))) {
        const a = resolve(root, 'play', g, 'audio');
        if (existsSync(a)) cpSync(a, join(out, 'play', g, 'audio'), { recursive: true });
      }
      const spread = (template, dir, items) => {
        for (const { id } of items) {
          mkdirSync(join(out, dir, id), { recursive: true });
          cpSync(join(out, template), join(out, dir, id, 'index.html'));
        }
        rmSync(join(out, template));
      };
      spread('game.html', 'games', data('games.js', 'GAMES'));
      spread('post.html', 'news', data('news.js', 'NEWS'));
    }
  };
}

export default defineConfig({
  plugins: [site()],
  build: {
    rollupOptions: {
      input: {
        home: page('index.html'),
        games: page('games/index.html'),
        game: page('game.html'),
        news: page('news/index.html'),
        post: page('post.html'),
        about: page('about/index.html'),
        missing: page('404.html'),
        sprig: page('play/sprig/index.html'),
        notjub: page('play/escape-from-notjub/index.html'),
        greggy: page('play/greggy-the-spidey/index.html')
      }
    }
  }
});
