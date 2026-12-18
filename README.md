# asking

A tiny site for asking someone out, one small plan at a time.

- **make.html**: you fill in the plan (who, what, when, where, a note) and pick how it opens. You get a link.
- **index.html**: what she sees when she opens the link. It starts with a short typed intro
  ("Hey <her name>, …"), then opens in one of eleven styles, each with its own animated world:
  - 💌 **Sealed letter** (candlelight): she breaks a wax seal, the letter slides out, the note writes itself
  - ✈️ **Boarding pass** (night sky): a foil-stamped cover flips into a ticket, a plane flies the route
  - ✨ **Scratch card** (glitter): she scratches the gold off a golden ticket, with sparkles
  - 🥠 **Fortune cookie** (lanterns): three taps to crack it, crumbs fly, the fortune slip unrolls
  - ⛅ **Weather forecast** (rain): a gloomy "12% chance of fun" until she taps Update forecast; the rain
    stops, the sky turns blue, the sun comes out and the chance climbs to 100%, hour by hour
  - 📸 **Polaroid** (fairy lights): she presses the shutter, the flash goes off, a photo slides out dark
    and develops as she shakes her phone or rubs it, then the caption writes itself. Add your own photo
    in the maker (it is shrunk and carried inside the link, never uploaded), or she gets a sunset drawing
  - 🌼 **Daisy** (falling petals): "loves me, loves me not" with your nerves as the chant. Each petal she
    plucks tumbles away with a note; the last one always says ask
  - 🌌 **Constellation** (night sky): she joins the stars into a heart, it gets named after her
    ("<her name> Major") and opens into a star certificate with the plan
  - 🌊 **Message in a bottle** (moonlit sea): a bottle drifts in on the waves, she pulls the cork with her
    finger until it pops, the bottle tips and the note slides out and unrolls into a parchment letter
  - 🛩️ **Paper plane** (dusk sky): a paper plane loops around the screen trailing dots until she
    catches it (or lets it land), then it unfolds, crease by crease, into a note on squared notebook paper
  - 💐 **Flower bouquet** (florist green): a wrapped bouquet of buds; she presses and holds and they bloom
    one by one in the warm light, then the little gift tag on the bow grows into a florist card with the
    plan and a key to what each flower means
  - 🎲 **Surprise me**: picks one at random

She answers with **I'm in**, **Yes, but another time** (she types a time), or **Not today**.
On yes, an ink stamp lands on the card and confetti (with hearts) goes off. If you picked a date and time,
she gets a live countdown and buttons to add it to Google, Apple or Outlook calendar.
Each answer opens WhatsApp with a reply already typed, sent to your number if you added it.

There are soft sound effects (made in the browser, no audio files) with a mute button,
and on Android the phone gives small vibrations on taps.
Anyone who has "reduce motion" turned on gets a calm version without the big animations.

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
- Fortunes and default opening lines: `FORTUNES` and `STYLE_INFO` in `common.js`
- Stamp words, button labels, confetti colours per style: `META` at the top of `invite.js`
- Colours and fonts: the variables at the top of `style.css` (one block per style)
- Background particles and sound effects: `fx.js`
- Wording on the cards (for example "Spontaneous Air" or "Just your stories"): `index.html`
