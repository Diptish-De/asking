# asking

A tiny site for asking someone out, one small plan at a time.

- **make.html**: you fill in the plan (who, what, when, where, a note) and pick how it opens. You get a link.
- **index.html**: what she sees when she opens the link. There are three ways it can open:
  - 💌 **Sealed letter**: a wax-sealed envelope she taps open
  - ✈️ **Boarding pass**: a ticket that flips over to show "Flight TEA-1218, Seat: next to me"
  - ✨ **Scratch card**: she scratches off the gold to reveal "You've won: Tea, with you"
  - 🎲 **Surprise me**: picks one of the three at random

She answers with **I'm in**, **Yes, but another time** (she types a time), or **Not today**.
Each answer opens WhatsApp with a reply already typed, sent to your number if you added it.

Nothing is stored anywhere. The whole invite is encoded in the part of the link after `#`.
So nothing personal ever goes into this repo, and old links keep working.

## Daily use

1. Open **https://diptish-de.github.io/asking/make.html**
2. Fill it in (your name, her name and your number are remembered on that device)
3. Tap **Send on WhatsApp** or **Copy**, and send it to her

## Working on it locally

```sh
npm run dev
```

Then open http://localhost:5173/make.html. There's nothing to install. Pages reload by themselves when you save a file.
If port 5173 is busy, the server takes the next free one and prints the address.

## Publishing changes

The site is hosted on GitHub Pages from the `main` branch, so pushing is publishing:

```sh
git add .
git commit -m "New idea"
git push
```

The live site updates about a minute after the push.

## Make it yours

- New plan ideas or note lines: edit `PRESETS` and `LINES` at the top of `make.js`
- Colours and fonts: the variables at the top of `style.css`
- Wording on the cards (for example "Spontaneous Air" or "Just your stories"): `index.html`
