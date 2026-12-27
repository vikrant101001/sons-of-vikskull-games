/* The story of Act 1, told as subtitles while you climb.

   Each beat has a height: how far above the forest floor Sprig must be standing
   for it to play. The whole climb is about 17,500 tall (the top bough is near 17,500).
   A beat plays once per climb: falling down and climbing back up never repeats it.
   Its lines show one after another, at the bottom of the screen.

   To add more story: add a beat { at: <height>, lines: [ ... ] } in height order.
   The ending's own lines are in index.html, inside <div id="cine">. */
window.SPRIG_LORE = [
  { at: 250, lines: [
    'They first came as traders, carrying gifts and food.',
    'Slowly, they became our friends. They respected us,',
    'and we respected them.',
    'There were only a few of them, back then.'
  ] },
  { at: 1600, lines: [
    'They asked for a small piece of land: just the hilltop, for their factory.',
    'They gave us work. They helped us with our lives.',
    'Nobody thought twice about it.'
  ] },
  { at: 3000, lines: [
    'You have to understand, our people were always wary of... others.',
    'We kept to the trees, and the trees kept us.',
    'So for strangers to become our friends, our family,',
    'you can imagine how kind they must have been.'
  ] },
  { at: 4400, lines: [
    'We called them the Mayang.',
    'Their families lived up by the factory.',
    'Sometimes their children came down the hill to play.'
  ] },
  { at: 5800, lines: [
    'One of them became my friend. Let\'s call her S.',
    'The first time I saw her, she was standing at the edge of the forest, too scared to come in.',
    'We were friends by sunset. I taught her to climb, the way we climb.',
    'She was terrible at it. She never gave up.'
  ] },
  { at: 7200, gift: true, lines: [
    'Some things I could never teach her.',
    'Some things were born in us. Most of them are forgotten now.',
    'We could pause time for a moment. Turn it back.',
    'We could leap in ways no one else could.',
    'The elders said we once could do much more, but it faded, year by year.',
    'No one knows where these gifts came from.',
    'Some said the crown jewel. Some said the trees.',
    'Some said the land itself, and how holy it was.',
    'No one knows for sure.'
  ] },
  { at: 8600, lines: [
    'But now, we have none of it.'
  ] },
  { at: 10000, lines: [
    'It happened all of a sudden.',
    'For days, S didn\'t come down to play.',
    'So I climbed the tallest tree, to see the hilltop. Her house. Maybe her.'
  ] },
  { at: 11400, lines: [
    'It took me a long time to reach the top.',
    'There was no one up there. Not a light in her window.',
    'It was late, so I slept up there, in the branches.'
  ] },
  { at: 12900, lines: [
    'This is the memory of that day. The one you are climbing through now.',
    'I wish that day had never ended.',
    'If only I could turn time back to it.',
    'Just once more.'
  ] },
  { at: 14600, lines: [
    'I still don\'t know why they did it.',
    'My people lost so much. Our homes, our trees,',
    'but most of all, our hope.',
    'We are scattered across the world now.',
    'But we will come back, if there is hope.'
  ] },
  { at: 16300, lines: [
    'Maybe, if I can bring back the crown jewel, that hope will return.',
    'And the crown jewel can do so much more than that.'
  ] }
];

// said once, the first time you rewind after hearing about the gifts
window.SPRIG_GIFT_LINE = 'See? Like that.';
