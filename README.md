# Glimmer & Gloom Hints

Shows which tiles to tap in Flight Rising's Glimmer & Gloom, from a screenshot of your game.

It works on any board size, for either side, using the fewest taps. The screenshot is read in your
browser and never uploaded. The page doesn't connect to Flight Rising, run anything on its site, or
play for you. It is unofficial, and Flight Rising hasn't said whether tools like it are allowed.

**Open it:** https://vexedpanda.github.io/glimmer-and-gloom/

## Set up sharing on Android (once)

1. Open the page above in **Chrome**.
2. Tap **⋮** (top right), then **Install and add shortcut**. Some versions of Chrome call this
   **Add to Home screen**.
3. Choose **Install**. A plain shortcut won't show up in the Share menu.
4. Wait for **G&G Hints** to appear with your other apps. This can take a minute.

## Share a screenshot (each round)

1. In Chrome, start a round and scroll or zoom until the **whole board** is showing.
2. Press **Power + Volume down** together to take a screenshot. On many Samsung phones you can also
   swipe the side of your hand across the screen.
3. A small preview appears for a few seconds. Tap its **Share** icon. If you miss it, open the
   screenshot in your gallery or Photos app and tap **Share** there.
4. Choose **G&G Hints**. The marked tiles are the ones to tap.
5. Switch back to Chrome and tap a marked tile in the game, then tap it in G&G Hints too, so the
   hints stay in step. If you hit a wrong tile in the game, tap the same one in G&G Hints and the
   hints will correct themselves.

Some things that make this quicker:

- **Keep it at the top of the Share menu:** on many phones you can press and hold **G&G Hints** in
  the Share menu and choose **Pin**.
- **See both at once:** use split screen, below.

### Game and hints one above the other

These steps are for Samsung phones. Other Android phones have similar options, with different names.

1. Open the game in Chrome, and open G&G Hints.
2. Open the recent apps view, tap the **Chrome icon** above its preview, and choose the split screen
   option. Then pick **G&G Hints** for the other half.
3. Drag the bar between them to give the game more room. Hold the phone upright to keep them stacked.
4. To open both together next time, tap the **bar between them**, then the **star** or **App pair**
   icon, and add it to your **Home screen**.

For each new round, take a screenshot, then tap **New** in G&G Hints and pick the newest picture.
That keeps both apps in place, which sharing might not. It's fine for the screenshot to show both
apps, as long as the whole game board is visible.

**G&G Hints isn't in the Share menu?** Look under **More** at the end of the app list. If it's not
there, remove it from your home screen and install it again from Chrome, making sure to choose
**Install**.

**Don't want to install it?** Open the page in any browser and tap **Choose a screenshot**.

## If something looks wrong

**Help** on the board screen goes back to the instructions. Your board is kept, so you can return to it.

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
