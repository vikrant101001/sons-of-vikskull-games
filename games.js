/*
  Every game on the site. Add one here and it shows up everywhere:
  the home page, the games page and its own page (/games/<id>/).

  id       folder name: the game lives in games/<id>/index.html
  view     'side' for platformers, 'above' for top-down (used by the games page filters)
  status   'Playable', 'Prototype' or 'Coming soon'
  art      wide picture for banners; thumb: picture for cards; shots: screenshots
*/
window.GAMES = [
  {
    id: 'sprig',
    title: 'Sprig',
    view: 'side',
    color: '#1f9d55',
    status: 'Prototype',
    genre: 'Platformer',
    chapter: 'Act 1: Learning to walk',
    tagline: 'A kid, a tall tree, and a second chance at every jump.',
    blurb: 'Act one prototype. Fling yourself up the forest, and rewind your mistakes.',
    art: '/assets/art/sprig-hero.jpg',
    thumb: '/assets/art/sprig-treehouse.jpg',
    shots: ['/assets/art/sprig-hero.jpg', '/assets/art/sprig-roll.jpg', '/assets/art/sprig-treehouse.jpg', '/assets/art/sprig-view.jpg', '/assets/art/sprig-story.jpg', '/assets/art/sprig-aim.jpg'],
    about: [
      'This is where it all started. A seven-year-old, a forest, and the tallest tree around, climbed one branch at a time just to see the view.',
      'Sprig doesn\'t run and jump like other heroes. You pull back and let go, and Sprig flies, tumbles, rolls and lands with real physics. When a jump goes wrong, hold rewind and take it back.',
      'The prototype covers the first climb of Act 1: across a whole forest and up the giant oak at its edge. Laid back, but not easy: a very good climber needs about five minutes, most people a lot longer.'
    ],
    features: [
      ['Pull back, let go', 'Aim like a slingshot. The harder you pull, the further Sprig flies.'],
      ['Rewind time', 'Missed the branch? Hold R and watch the world run backwards.'],
      ['Climb the whole forest', 'Forty trees, back and forth: branches, bracket fungus, rope bridges, hanging baskets, nailed-on rungs, and birds you can ride.'],
      ['A little acorn, a big climb', 'Sprig curls into a seed when you fling it hard, wraps up in its leaf cloak, and sits down to look at the view if you let it.']
    ],
    controls: [
      ['Aim and fling', 'Drag back with the mouse, or arrows then Space', 'Drag back with your finger'],
      ['Rewind', 'Hold R', 'Hold the Rewind button'],
      ['Skip the opening', 'Any key', 'Tap']
    ],
    platforms: 'Browser · keyboard, mouse or touch'
  }
];
