# Math Flash ⚡

Flashcards for math facts: adding, subtracting, multiplying and dividing.
Made for a 4th grader to practice on a tablet or a laptop.

## How it works

**Signing on.** The first time, she types her name and picks a picture.
After that, she taps her name on "Who's practicing?". There's no password.
The tablet remembers who signed on last. "Switch" (top left) signs out.
More players can be added, for example a sister.

**Practicing.** She picks one of the four big buttons, chooses what to practice,
and presses Start:

- Adding and subtracting: up to 10, up to 20, or bigger two-digit numbers
- Multiplying: which times tables (0 to 12), up to × 10 or × 12
- Dividing: which numbers to divide by (1 to 12)
- 10, 20 or 30 cards in a round

She types the answer on the big number pad (or a keyboard) and presses ✓.

- **Right:** a star, and the next card slides in.
- **Wrong:** "Not quite. Try again!"
- **Wrong twice, or "Show me the answer":** the card flips over. It shows the
  answer, a tip (like "Make a 10" or "Double, then double again"), and a dot
  picture. A card she missed comes back a few cards later for another try.

There's no timer. Speed is measured quietly for the grown-ups screen only.

**Mix it up** mixes all four kinds. **Tricky facts** practices only the facts
she missed the last time she saw them.

**My facts** is a chart of every fact, colored:
gray = not tried, red = tricky, yellow = getting there, green = knows it.
A fact turns green after she gets it right on the first try 3 times in a row.

## The grown-ups screen

Press and **hold** the ⚙️ in the bottom right corner for 1.5 seconds. It shows,
for each player: cards each day this week, how they're doing on each kind
(right on the first try, seconds per card), and the facts missed most. You
can also rename a player, start them over, or remove them there.

## Where progress is saved

On each device, inside the web browser. Nothing is sent anywhere. The tablet
and the laptop each keep their own stars and chart.

Clearing the browser's data for the site erases progress on that device.
Adding the app to the home screen helps keep it safe (iPads in particular
can clear saved data for websites that aren't on the home screen and haven't
been opened for a few weeks).

## Trying it on this Mac

The app needs a tiny web server (double-clicking `index.html` won't work).
In Terminal:

```
cd ~/Documents/claude/math-flash
python3 -m http.server 8660
```

Then open http://localhost:8660 in Chrome. Press Ctrl+C in Terminal to stop.

## The files

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `css/style.css` | Colors, sizes, the card flip |
| `js/main.js` | Starts the app. Sign-on, home, and "get ready" screens |
| `js/play.js` | The flashcards and the "round finished" screen |
| `js/facts.js` | The math: problems, answers, tips, which cards come up |
| `js/progress.js` | Saving players and progress (the only file that saves anything) |
| `js/my-facts.js` | The My facts chart |
| `js/parent.js` | The grown-ups screen |
| `js/ui.js` | Small helpers: buttons, sounds, confetti |
| `sw.js` | Lets the app open with no internet |
| `manifest.json`, `icons/` | For "Add to Home screen" (`tools/make-icons.py` draws the icon) |
| `tests/facts.test.mjs` | Checks every answer and every tip |

## Checking the math

```
node tests/facts.test.mjs
```

It works out every fact's answer from scratch and checks the math written
in every tip (for example that "Make a 10: 8 + 2 = 10" is true), plus
thousands of two-digit problems. It should end with "0 failed".
