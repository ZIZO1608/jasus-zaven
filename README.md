# جاسوس

![جاسوس](icons/og.png)

لعبة سهرة لحد ٣٠ شخص. كل واحد بيفوت من موبايلو برابط أو كود، أو موبايل واحد بيلف عالكل. الكل بيعرف الكلمة السرية، إلا واحد: **الجاسوس**.
اسألوا بعض، شكّوا ببعض، وأشّروا عليه قبل ما يحزر الكلمة.

**Live:** https://jasus.zavenjooharian.com

A party game in Syrian Arabic for 3 to 30 players. No accounts, no build step, no dependencies.

- **Everyone on their own phone:** the host opens the site on the main screen and shares the link or QR. Each person types a name, gets a secret file, and votes privately. The timer stays on the main screen.
- **One phone passed around:** works offline, best up to 8 players.

## How a round goes

1. Everyone long-presses the fingerprint to open their own yellow file. The spy only sees the topic.
2. Players question each other while the spy watches from behind his newspaper. A surprise telegram lands halfway.
3. Vote from the phones, or count to three and point. The accused opens their file in front of everyone.
4. A caught spy has 20 seconds (30 for a ring) to guess the word and steal the win.
5. The round comes out as a newspaper front page, ready to send to the group.

| Role | Opens at | Knows the word | Wins when |
|---|---|---|---|
| أهل الحارة | always | yes | the spy is caught and guesses wrong (1 point) |
| الجاسوس | always | no | nobody catches him (3), or he guesses the word (2) |
| العميل | 6 players | yes | the spy wins (2 or 1) |
| المحقق | 6 players | yes | with أهل الحارة, and can check one person |
| المجنون | 6 players | yes | people point at him (3) |
| الملخبط | 9 players | has a different word and doesn't know it | with أهل الحارة |
| الأصحاب | 12 players | yes, and two of them trust each other | with أهل الحارة |

Big groups get more spies: 2 from 9 players, 3 from 15, 4 from 22. Spies know each other, and catching one is enough.

## Change the words

Everything written in the game is in [`js/words.js`](js/words.js): word packs, ready questions, telegrams and newspaper headlines. Add a word to a pack and push. The tour text is in [`js/tours.js`](js/tours.js).

## Run it

```bash
node server.js   # then open http://localhost:3000 (Node 18+)
node --test      # rules, scoring and word packs
```

## Deploy on Coolify

1. New resource, pick this repository, branch `main`.
2. Build pack: **Dockerfile**. Port: **80**.
3. Domain: `https://jasus.zavenjooharian.com`.
4. DNS: an `A` record named `jasus` that points to the server's IP.
5. Deploy. With auto deploy on, every push to `main` goes live.

Run **one copy only**: rooms live in the server's memory. If it restarts mid-game, the host's screen reopens the same room and the phones rejoin by themselves.

## What is where

| Path | What it holds |
|---|---|
| `server.js` | serves the site and carries the live rooms |
| `js/app.js` | screens and game flow, on the main screen |
| `js/guest.js` | the phone that joined by link |
| `js/room.js` | the live connection between them |
| `js/rules.js` | roles, results and points, without any UI |
| `js/art.js` | every drawing, as SVG in code |
| `js/sound.js` | every sound, synthesised with WebAudio |
| `js/share.js` | the shareable newspaper picture |
| `vendor/site-tour.js` | the tour engine |
| `sw.js` | offline support |

Two rules to keep when you change things:

- **Newspaper means public, yellow file means secret.**
- **Nothing may differ by role** on a secret screen: same colours, same sounds, same number of taps. Otherwise the light on someone's face gives them away.

Fonts: [Rakkas](https://fonts.google.com/specimen/Rakkas) and [IBM Plex Sans Arabic](https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic), both under the SIL Open Font License.
