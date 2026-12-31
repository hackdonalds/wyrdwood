<p align="center">
  <img src="docs/banner.jpg" alt="Wyrdwood: a village at golden hour, with an inn, a bridge over a river and a castle tower" width="100%">
</p>

<p align="center">
  <b>A 3D tabletop you build with a fingertip.</b><br>
  Raise a village, invite your friends with a link, and play from any phone.
</p>

<p align="center">
  <a href="https://hackdonalds.github.io/wyrdwood/"><img src="docs/play.svg" alt="Play in the browser" height="58"></a>
</p>

## Build by drawing

<p align="center"><img src="docs/build.gif" alt="A house is drawn, pulled taller, then given a river and a path; a bridge and a door appear by themselves" width="800"></p>

There are no tiles and no grid. Drag out a house, pull its walls and roof, draw a river, then draw a path across it. The bridge, the door, the gates in your fences and the furniture in the rooms work themselves out, and rearrange themselves when you change your mind.

- **Buildings** in five styles, up to four storeys, square or round. They join up when they touch.
- **Lines** for paths, rivers, garden walls, fences and hedges. Tap a picked line to add a point, drag one point onto another to merge them, and join the ends to make a ring. Pull the handle on a wall, fence or hedge to make it taller.
- **Rooms** furnished as taverns, smithies, libraries, chapels and more, from over 75 props.
- **Inside view** for every storey, with inner walls and doors you draw yourself.

## Play at the same table

<p align="center">
  <img src="docs/phone-play.jpg" alt="Play mode on a phone" width="32%">
  <img src="docs/phone-build.jpg" alt="Build mode, with handles around the picked house" width="32%">
  <img src="docs/phone-inside.jpg" alt="Inside the tavern at night" width="32%">
</p>

<p align="center"><img src="docs/behind.jpg" alt="Standing behind a knight at the bridge, with a goblin and a skeleton waiting on the other side" width="100%"></p>

- **Minis** walk around furniture and through doors. Tap to send them, drag to carry them, turn them with the handle at their feet.
- **Everyone has their own.** In the Players menu the GM taps the minis each player controls. Nobody can move the rest.
- **Behind your mini:** zoom all the way in and look over its shoulder.
- **Hands:** tap things to pick up, search or break them; carry, throw and hand them over. Secrets the GM hid are found with a roll.
- **Elements:** fire spreads and leaves ruins, ice bridges a river, lightning runs through water. One undo repairs it all.
- **Dice** are real 3D dice that bounce off your walls. A natural 20 gets the slow-motion it deserves.
- **Fights:** attacks rolled on one card, where the GM says with a tap whether they hit; turn order with rounds, conditions that show on the minis (ice, flames, chains, stars…), hit points, spell areas in exact feet that say who is hit, and a ruler everyone sees.
- **Your own minis** from a photo or drawing, printed on a standing card, or from a 3D file.
- **Game master tools:** fog of war that you brush away or that opens as the heroes walk, rolls you ask players for, hidden rolls, private notes, the hour and weather, a title card on every screen, and a shelf of scenes to switch between or save as files.
- **Direct:** a third mode for telling the story. A remote plays the next cue with one tap, your notes stay beside the board, the heroes are one tap away, pins on the board play a cue and bring every camera there, a cue turns up when a hero comes near its pin, and Stop silences every device. The eye brings everybody's camera to your view.
- **Sounds:** a soundtrack of fourteen tracks that blend into each other, and a board of sound effects that pile up. Play them on every device, only on the TV or only on yours, let the music follow the game, or give a cue its own.
- **On a TV:** open the TV link on any device plugged into a television. It shows what players see, without buttons, and you move its camera, let it wander, or keep it dark.
- **Cues:** moments you prepared, such as a title, words read aloud, a sound and a sky, played on every screen with one tap.
- **A Christmas story to play:** pick *Christmas village* under New scene. Notes, secrets and cues are in it, for about two hours with the family.
- **Your table, your guests.** Remove a player and the invite link changes; the others follow by themselves.

## Set the mood in one tap

<p align="center"><img src="docs/moods.jpg" alt="The same village in golden hour, moonlight, horror and dark storm" width="100%"></p>

A Christmas mood brings snow, bells and carols. Any hour, six kinds of weather and four seasons, with puddles, settling snow and lightning. The wind, river, fire, rain and tavern you hear are field recordings.

## Start a table

1. Open **[the game](https://hackdonalds.github.io/wyrdwood/)**. You are the GM of your own table, with an example village to take apart.
2. Tap **Invite** and share the link or QR code.
3. Players open it on their phones. No accounts, no installs.

Tables sync, encrypted, over public [Nostr](https://nostr.com) relays, so there is no game server. The key is only in the invite link: anyone with the link can join.

> [!NOTE]
> The GM's key lives in the browser that made the table. Clearing that browser's data gives up GM rights to it. Fog is applied on each player's device, so a player with developer tools could look behind it.

## Run it yourself

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static files in dist/, for any HTTPS host
```

Every push to `main` deploys to GitHub Pages.

## The AI helper

<p align="center"><img src="docs/ai.jpg" alt="The helper stages an ambush while play goes on; the innkeeper speaks Turkish to one player; another reads the story in Lithuanian" width="100%"></p>

Open the menu and tap **Connect an AI** (game master only). OpenRouter connects with one tap; any other service that speaks OpenAI's chat format and allows web pages works with its address, key and model. The default model is a quick and cheap one: most requests take one to five seconds and cost a fraction of a cent.

Then tap the ember and say what should happen: *"Two goblins ambush them at the bridge"*, *"Add a smithy next to the tavern"*, *"Let the innkeeper refuse, but nervously"*, *"What happened so far?"*, *"Play the wolves"*, *"Write a cue for when they open the chest"*, *"Make the TV dark"*. It runs in the background while everyone plays on.

A ChatGPT plan cannot be connected: OpenAI does not let web pages read the answers.

## Game master from the Claude app

Run the table from the Claude app on your phone: *"Two goblins ambush them at the bridge"*, *"Make it a stormy night"*, *"Sculpt a stone golem with a lantern and put it by the well"*. Claude sees the board, takes pictures of it, and can do whatever a game master can by hand. It needs no AI account in the game.

1. Put the connector in [`mcp/`](mcp) on your own Cloudflare account: `npx wrangler deploy -c mcp/wrangler.jsonc`.
2. Open the game on a laptop or tablet that stays on. Menu → **Claude app** → enter the address of the connector. You get a code.
3. On claude.ai, add a custom connector with the address of yours and `/mcp` at the end, choose Connect and type the code. It then works in the app on your phone too.

Claude plays at the table that is open in the browser that gave the code; if there are several tabs, the one opened last. A phone stops web pages in the background, so the game cannot run on the phone you talk to Claude on. Opening another map, deleting things and removing players is asked on the screen of the game, unless you turn on *Full control* there. Models Claude makes or fetches are 3D on that device; players see a card with their picture.

## Voices

Characters and the narrator are read aloud on every player's device, each in their own language. Out of the box each device uses its own voices. For lifelike ones the game master picks [ElevenLabs](https://elevenlabs.io) or [Fish Audio](https://fish.audio) under **Voices** in the menu and enters a key:

- The key stays on the game master's device, encrypted. That device makes the sound and sends it to the players, encrypted like the rest of the table.
- Each character keeps one voice; pick another on its panel. Copies of real people's voices are never given out by themselves.
- Every language at the table is made and paid for separately. With Eleven v4 Turbo a character of text costs half a credit. Fish Audio has a free model, which takes 10 to 15 seconds before it speaks, and a paid one. Lines typed by players use the voice of the device.
- Moods go in the text: `[angry] Get out! [whispering] They are listening.`

## Minis of your own

Turn a photo or drawing into a standing card. Crop it, rub parts away or take the background off with one tap. That happens on the device: a plain background goes at once, and for photos a small network ([Silueta](tools/cut/README.md), Apache 2.0) is fetched once, 34 MB.

## Languages

English, Turkish and Lithuanian. To add one, write `src/i18n/<code>.js` with the same keys as `tr.js` and add a line to `LANGS` in `src/i18n/index.js`. The AI helper picks the new language up by itself. `npm test -- lang` finds texts that were missed or do not fit.

<details>
<summary><b>How the code fits together</b></summary>

Vanilla JavaScript, [three.js](https://threejs.org) and [Vite](https://vite.dev). Buildings, props, plants and textures are generated in code; only the character minis are model files.

| File | Job |
|---|---|
| `src/world.js` | The scene: a list of free-form objects. Works out doors, windows, gates and bridges. |
| `src/geo.js`, `src/build.js`, `src/wares.js` | Turn each object into stones, timbers, tiles and furniture, fitted around its neighbours. |
| `src/rooms.js` | Furnishes houses, and refits them when the house changes. |
| `src/scene.js` | View, camera, surfaces, picking and minis. |
| `src/sky.js`, `src/moods.js` | Time, weather, seasons and mood presets. |
| `src/lens.js`, `src/ao.js`, `src/light.js`, `src/lamps.js` | Bloom, depth of field, contact shadows, lamplight and the shadows it throws. |
| `src/dice.js`, `src/fx.js`, `src/blaze.js` | Dice physics, spell areas, flames and the marks that stay. |
| `src/director.js` | The camera moves for dice, attacks and openings. |
| `src/walk.js`, `src/folk.js`, `src/birds.js` | Routes for minis; cats, boats and birds. |
| `src/sound.js`, `src/jukebox.js`, `src/tracks.js` | Ambient mix and one-shot sounds; the soundtrack, which blends from track to track; the lists of both. |
| `src/net.js` | Nostr client. The default relays are at the top. |
| `src/quality.js` | Trades detail for speed on slow phones. |
| `src/main.js` | Interface, touch input and table state. |
| `src/app.js`, `src/mods/` | Extension points, and one file per feature: scenes, turns, attacks and hit points (`fight`), fog that opens (`scout`), asked rolls (`checks`), arriving players (`welcome`), carrying and secrets (`hands`), fire, ice and lightning (`elements`), conditions, notes, ruler, own minis, tour. |
| `src/ai/` | The AI helper: the connection (`link`, `wire`), the agent (`agent`, on [pi-agent-core](https://github.com/earendil-works/pi)), what it can see and do (`tools`), translation (`words`), voices (`voice`). |
| `mcp/worker.js`, `src/mods/claude.js`, `src/ai/claude.js` | The Claude app: the remote connector (a Cloudflare Worker), the tab's end of it, and the tools only Claude needs. |
| `src/mods/direct.js`, `src/mods/tv.js` | Direct mode, a layer over Play; and the screen that only watches. |
| `src/i18n/` | The languages. |
| `src/yule.js`, `src/chime.js`, `src/maps/tale.js` | Christmas: its props, its bells, and the story of its two maps. |
| `src/maps/plan.js` | Turns a written plan into a map, or adds it to the board. |
| `tests/` | Browser tests. `npm test` runs them all. |

**Sync.** Live messages are ephemeral events (kind 21117); the GM's latest scene is a replaceable event (kind 30078), so players can join while the GM is away. Content is NIP-44 encrypted. Scene, time and weather changes only count when signed by the GM's key, and so does who controls which mini. Every device ignores moves for a mini the sender does not control.

**Adding a mini.** Run `node tools/shrink-minis.mjs in.glb public/minis/name.glb`, then add it to `KINDS` in `src/scene.js` and `KIND` in `src/maps/plan.js` (so the AI knows it), with a 112 px picture in `src/thumbs`. Its first base is set in `src/bases.js`, its voice in `src/mods/cast.js`.

</details>

## Credits

- **Sounds:** CC0 and public-domain recordings. Every recordist is listed in [`credits.json`](public/sound/credits.json) and in the game's settings.
- **Type:** [Almendra](src/fonts/almendra-OFL.txt) and Alegreya Sans, both under the SIL Open Font License.
- **Minis:** made with [Meshy](https://www.meshy.ai), except the snow golem, which was sculpted in code and Blender.
