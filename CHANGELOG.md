# Changelog

## 2.0.4

- Millennium: the plugin no longer waits for a plugin config that does not answer; it then uses
  its own copy of the settings. Storage that fails or hangs no longer keeps a page held or stops
  the plugin.
- Millennium: the settings panel and the store pages share their settings again. Millennium
  stored the config key as the value instead of the settings, so changes in the panel never reached
  the store pages and the panel showed the defaults.

## 2.0.3

- AI games that are not blurred, because their level is below the minimum, all their kinds of
  use are left out or they are always shown, keep the small AI sign with their level on their
  tiles, so their AI use stays in sight. Steam's game hover shows the info for them too, without
  blurring.
- The sign on tiles sits flush with the image's left edge at the top, below Steam's own banners
  such as the wishlist one. Closed it is only a small, square AI badge in the level's color with
  a shadow, like the wishlist banner; on hover it slides open to the right with level and tags,
  without growing in height.
- Steam's "..." options button moves to the bottom of the tile. At the top it covered Steam's
  own wishlist and library banners; they move up into its place, as far from the top as the
  button is from the bottom.
- The sign also moves below Steam's newer banners, such as the wishlist one in the search
  suggestions, which have no stable class name. Those banners move up the same way, and folded
  they are as wide as the folded sign.
- Wishlist: the trailer on hover is no longer moved up by the sign, and the sign sits on the
  trailer's corner while it plays.
- With blurring off, a game's sign looks the same whatever the minimum level: it always sits on
  the capsule, also in search rows and suggestions, instead of reaching over the title.
- The sign in the search suggestions shows its whole level; tags give way first.
- The AI info in Steam's game hover looks like Steam's review box, without an extra heading. It
  stays once loaded, so it is there at once when the hover opens again, and an empty box holds
  its place while the rating loads, so the hover no longer jumps.
- Millennium: settings are saved again. The plugin config and the store's own copy carry the
  time they were saved, and the newer one wins, so a config that could not be written no longer
  undoes a change.

## 2.0.2

- The main carousel of the store front is blurred again; Steam now shows its art as background
  images, which it only sets when a slide comes in.
- Preview videos of AI games, such as the trailer in the preview next to "Popular New Releases"
  or the carousel's microtrailers, no longer start on hover while they are blurred. They follow
  the "stop trailers" setting.
- "Show" on a game in a tab list such as "Popular New Releases" now also reveals its preview
  next to the list right away, instead of only after looking at another game.
- Cards with the price or play time below the cover, as in "Recommended based on the games you
  play", the sales and "Similar to games you've played", are covered and blurred only on the
  cover; the price stays readable. Rows with text beside the cover stay covered as a whole.
- In the discovery queue the trailer's play sign no longer sits on the info of an AI game, and
  narrow covers no longer cut off the level.
- The rating in Steam's light game hover sits on a dark band, so levels like "Unclear" are
  readable there.

## 2.0.1

- Links to GitHub (report a wrong rating, star the project, the author) are real links. In the
  Steam client they open in your own browser instead of a Steam window.
- A small button next to each of them copies the link.

## 2.0.0

- The own wishlist shows how many of its games disclose AI and lists them, checking games not
  rated yet in the background.
- When a game on the wishlist adds an AI disclosure or changes it, the Unslop button in the store
  header shows a count; it opens the news first, then the settings.
- The Chrome popup and the Millennium settings have the switches of the "Behavior" tab too.
- Event and news cards are no longer blurred as game tiles; they show the event's own art.
- "Placeholder voices were replaced with AI voices" no longer reads as a placeholder, and the
  German "Sprecher" and "vertont" count as voices.
- "Wrong rating? Report it on GitHub" in the reason dialog opens an issue form with the game,
  its store page, the shown rating, the developer's statement and the version filled in.
- New "Behavior" tab in the settings: blurring images, asking before a game page opens, warning
  before paying and stopping trailers can each be turned off. With all of them off, Steam
  Unslop works as an information mode: images stay sharp, a small sign on each tile shows the
  level and tags and opens the reason, and nothing blocks browsing, opening or buying.
- Trailers on the page of an AI game no longer start on their own; they play once you start
  them yourself.
- A game shown with "Show" stays sharp but keeps a small sign with its level and tags on its
  image, which opens the reason. Its page opens without asking again, for five minutes.
- The "Star on GitHub" reminder shows once and does not come back after closing it, also for
  those who closed it before. The settings keep a small link to it.
- The first settings tab is called "Rating", as blurring itself moved to "Behavior".
- A language model used for translation or code no longer counts as live AI, and "unable to
  translate by hand" no longer reads as reworked by hand. A use after "..., so ..." counts on its
  own. Games already rated are rated again.

## 1.9.1

- The bundle dialog and the cart warning no longer leave empty space below a short developer
  statement when there is only one game to show.

## 1.9.0

- Kinds of use chosen in the settings are left out of the rating: the level is worked out from
  the other tags, and a game with nothing else is not blurred; it reads "Left out" instead of a
  level. Left out tags show greyed out and struck through, after the counted ones. A change shows
  at once on tiles, game pages and open dialogs, without reloading.
- Dialogue or voices generated by live AI count as live AI only, not as story and text or voices
  as well. Leaving out live AI therefore leaves nothing of that use behind. Games already rated
  are rated again.

## 1.8.0

- "Continue to payment" in the cart first warns when the cart holds games with an AI
  disclosure, listing each with its rating; the games of bundles in the cart are checked too.
  Which games count follows the blur level and the exceptions. If the cart cannot be checked in
  time, the payment goes ahead as usual.
- Bundles are blurred when one of their games is: their overlay sums up the AI use, and
  "Reason" lists the bundle's AI games with their ratings. Bundles cannot be ignored on Steam,
  so they have no "Ignore" button.
- The bundle dialog and the cart warning show the AI games one page each, strongest first, with
  level, tags and the developer's statement; the arrows or the arrow keys turn the pages.
- Low tiles such as the ones in the cart show their tags in one line: the strongest ones, and
  "+N" for the rest, named in its tooltip.
- Statements about human work with describing words, such as "made by our talented team of
  artists", no longer count as AI use. Games already rated are rated again.

## 1.7.0

- Game pages without an AI disclosure show "Report AI slop", which opens Steam's report dialog
  for undisclosed AI content. Steam has no report reason for AI, so you choose the reason and
  describe what you noticed.

## 1.6.2

- Uses named after an exception in a denial now count: "No AI was used except for the voice
  acting" is rated as voices instead of no AI. In an affirmative statement, an exception leaves
  that part out ("AI for all textures except the portraits").
- AI assets that the developer's team replaces lower the level and mark it as uncertain, e.g.
  "such assets are replaced by our art and development teams". Content replaced by AI, such as
  "replaced with AI voices", is not lowered.
- Games rated by the previous detection are rated again.
- The README explains the limits: only disclosed AI is found, so a blurred game is more open
  about its AI use, not necessarily worse.

## 1.6.1

- Games already in the cache are rated again when the detection has changed, instead of keeping
  an outdated rating for up to a week. If the store page cannot be loaded, the old rating still
  applies; ignored games stay ignored.
- The buttons of the reason dialog no longer run past its edge with long labels, e.g. in German.

## 1.6.0

First release.

- Blurs games with an AI disclosure everywhere in the Steam store: capsules, search results and
  suggestions, lists, the wishlist, bundles, hover popovers, screenshots and trailers.
- Rates the AI use as Low, Medium or High with tags for what it was used for (art, 3D models,
  video, voices, music, sound effects, text, marketing, translation, code, concepts, upscaling and
  live AI), and marks the rating as uncertain when the developer qualifies the use (reworked,
  starting point only, upscaled, optional, placeholder, unintended at most, denies using AI).
- Reads the disclosure in every Steam store language; keywords cover English and German
  statements, plus Chinese, Japanese and Korean ones.
- Asks before showing the page of an AI game; a badge below the title shows the rating.
- Settings for the level from which games are blurred, with a quiz that suggests a level from
  eight example disclosures, and exceptions: kinds of use that alone never blur a game, and games
  that are always shown. Opened by the Unslop button in the store header and the gear in every
  dialog; the level is also in the Chrome popup and the Millennium settings. A short tutorial
  runs on the first start.
- Show a game anyway, or put it on Steam's ignore list (and remove it from your own wishlist).
- Store tabs share their results and rate limits; ratings are cached for 7 days without the
  statement texts, which the dialog loads on demand.
- Available as a Chrome extension and as a Millennium plugin for the Steam client, through
  GitHub Releases only.
- Licensed under the Apache License 2.0.
