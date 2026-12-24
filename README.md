# Glimmer & Gloom Hints

Shows which tiles to tap in Flight Rising's Glimmer & Gloom, from a screenshot of your game.

It works on any board size, for either side, using the fewest taps. The screenshot is read in your
browser and never uploaded. The page doesn't connect to Flight Rising, run anything on its site, or
play for you. It is unofficial, and Flight Rising hasn't said whether tools like it are allowed.

## Using it

1. Take a screenshot with the whole board showing.
2. Share it to **G&G Hints**, or open the page and choose the screenshot.
3. Tap each marked tile in the game, and tap it here too to keep the hints in step. If you hit a
   wrong tile in the game, tap the same one here and the hints will correct themselves.

To get **G&G Hints** in Android's Share menu, open the page in Chrome and install it from the ⋮ menu
with **Add to Home screen**.

If a tile was misread, use **Fix board**. `manual.html` is the original solver, where you enter the
bottom edges of a Hard or Very Hard board by hand.

## Development

There is no build step. Serve the folder with any static server, and run the tests with `npm test`.

- `detect.js` finds the board in an image
- `solve.js` works out the taps
- `app.js` is the page itself
- `sw.js` receives shared screenshots and keeps the page working offline

## Credits and license

`manual.html` is a fork of
[LegoFigure11's solver](https://legofigure11.github.io/fr/glimmer-and-gloom/), extracted with its
commit history from
[LegoFigure11/legofigure11.github.io](https://github.com/LegoFigure11/legofigure11.github.io) at
commit `0d7c33b918294e03b9bb4a848906c640bc4e12ed`, with the original site's Jekyll layout,
navigation and Google Analytics removed. Its solving method is by sQld, Catradora, JumboDS64 and
others credited on the page.

Solving any board as a system of equations follows the approach of
[cjlarose's solver extension](https://github.com/cjlarose/glimmer-and-gloom-solver-extension).

Licensed under [GPL-3.0](LICENSE).
