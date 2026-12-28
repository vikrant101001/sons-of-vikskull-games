/*
  Every game on the site. Add one here and it shows up everywhere:
  the home page, the games page and its own page (/games/<id>/).

  id       folder name: the game lives in games/<id>/index.html
  view     'side' for platformers, 'above' for top-down (used by the games page filters)
  status   'Playable', 'Prototype' or 'Coming soon'
  art      wide picture for banners; thumb: picture for cards; shots: screenshots
  bright   true if the art is so light that words on it need it dimmed on phones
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
  },
  {
    id: 'escape-from-notjub',
    title: 'Escape from Notjub',
    view: 'above',
    color: '#7a2320',
    status: 'Prototype',
    genre: 'Survival stealth',
    tagline: 'One gunman. Nine people. Get them out alive.',
    blurb: 'Nine people are trapped in a building with a gunman. Nobody moves unless you move them.',
    art: '/assets/art/notjub-hero.jpg',
    thumb: '/assets/art/notjub-gunman.jpg',
    shots: ['/assets/art/notjub-hero.jpg', '/assets/art/notjub-search.jpg', '/assets/art/notjub-nine.jpg', '/assets/art/notjub-gunman.jpg', '/assets/art/notjub-building.jpg'],
    about: [
      'A gunman has walked into the building, and every way out is chained shut. Nine people are still inside. You guide all of them, one at a time.',
      'First, search the drawers and cabinets for the floor plan. It shows the exits, the phones and the security room, where the key is kept. While one person searches, another may have to make a noise somewhere else.',
      'You can unlock a door and run, or call the police and survive the two minutes until they arrive. The more people who live, the better you did. This game has gun violence and blood.'
    ],
    features: [
      ['Nine lives, one of you', 'Nobody moves on their own. Whoever you are not watching is standing still.'],
      ['Search for the way out', 'Open drawers, cabinets and lockers. The floor plan is somewhere new every time.'],
      ['Draw him away', 'He follows sound. A shout can save someone, and cost the person who shouted.'],
      ['Two ways to survive', 'Find the key and leave together, or make a loud call for help and hold on.']
    ],
    controls: [
      ['Choose a person', 'Click them, or press 1 to 9', 'Tap them'],
      ['Move', 'Click a place, or WASD', 'Tap a place'],
      ['Run', 'Double-click a place, or hold Shift', 'The Run button'],
      ['Search or use', 'E, or click it', 'Tap it, or the Use button'],
      ['Crouch', 'C', 'The Crouch button'],
      ['Shout', 'F', 'The Shout button'],
      ['Zoom', 'Mouse wheel', 'Pinch'],
      ['Floor plan', 'M', 'Tap the small plan']
    ],
    platforms: 'Browser · keyboard, mouse or touch'
  },
  {
    id: 'greggy-the-spidey',
    title: 'Greggy the Spidey',
    view: 'above',
    color: '#54365c',
    status: 'Prototype',
    genre: 'Comedy stealth',
    chapter: 'The Escape: The House',
    tagline: 'He woke up as a giant spider. He still has work.',
    blurb: 'Greggy woke up as a giant spider. Get him out of the house before his family sees him.',
    art: '/assets/art/greggy-house.jpg',
    bright: true,
    thumb: '/assets/art/greggy-wake.jpg',
    shots: ['/assets/art/greggy-house.jpg', '/assets/art/greggy-wake.jpg', '/assets/art/greggy-dad.jpg', '/assets/art/greggy-chains.jpg', '/assets/art/greggy-hero.jpg'],
    about: [
      'Greggy wakes up late for work and finds out he is a giant spider. It might be the gas station sandwich. Mom is already knocking.',
      'Talk your way past her, get the bedroom door open with a stick, and then the whole house is in the way. Mom, Dad and Sis are all up, and none of them like spiders.',
      'There are four ways out, and every one is stuck. Find the thing that opens it and work it loose while the house carries on beside you. This game has strong language.'
    ],
    features: [
      ['No hands, eight legs', 'Pull a door with a stick, lift a window with a plunger, slide off chains with a coat hanger.'],
      ['Watch both halves', 'The screen splits when you work on a door. Your family keeps walking on the other side.'],
      ['Hide under things', 'Beds, tables and benches are all big enough for a spider.'],
      ['Different every time', 'The locks and the objects that open them change with every try.']
    ],
    controls: [
      ['Move', 'WASD or arrows', 'Drag'],
      ['Scuttle (fast and loud)', 'Hold Shift', 'The Scuttle button'],
      ['Take, look, open', 'E', 'The Use button'],
      ['Work on a door', 'Hold and drag the mouse', 'Drag on the close-up'],
      ['Step away', 'Q, or any move key', 'The Step away button'],
      ['Pause', 'Esc', '']
    ],
    platforms: 'Browser · keyboard and mouse, or touch'
  }
];
