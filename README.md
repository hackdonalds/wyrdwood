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
- **Your own minis** from a photo or drawing, printed on a standing card, or from a 3D file that everyone at the table sees in 3D.
- **Game master tools:** fog of war that you brush away or that opens as the heroes walk, rolls you ask players for, hidden rolls, private notes, the hour and weather, a title card on every screen, and a shelf of scenes to switch between or save as files.
- **Direct:** a third mode for telling the story. A remote plays the next cue with one tap, your notes stay beside the board, the heroes are one tap away, pins on the board play a cue and bring every camera there, a cue turns up when a hero comes near its pin, and Stop silences every device. The eye brings everybody's camera to your view.
- **Sounds:** a soundtrack of fourteen tracks that blend into each other, and a board of sound effects that pile up. Play them on every device, only on the TV or only on yours, let the music follow the game, or give a cue its own.
- **On a TV:** open the TV link on any device plugged into a television. It shows what players see, without buttons, and you move its camera, let it wander, or keep it dark.
- **Cues:** moments you prepared, such as a title, words read aloud, a sound and a sky, played on every screen with one tap.
- **A Christmas story to play:** pick *Christmas village* under New scene. Notes, secrets and cues are in it, for about two hours with the family.
- **Your table, your guests.** Give the table a name, take a player off it, and copy a link that makes you the game master on another device too.

## Set the mood in one tap

<p align="center"><img src="docs/moods.jpg" alt="The same village in golden hour, moonlight, horror and dark storm" width="100%"></p>

A Christmas mood brings snow, bells and carols. Any hour, six kinds of weather and four seasons, with puddles, settling snow and lightning. The wind, river, fire, rain and tavern you hear are field recordings.

## Start a table

1. Open **[the game](https://hackdonalds.github.io/wyrdwood/)**. You are the GM of your own table, with an example village to take apart.
2. Tap **Invite** and share the link or QR code.
3. Players open it on their phones. No accounts, no installs.

Boards, scenes, notes and minis are saved in your browser. The server passes on what happens at a table, and keeps the tables that are in use in memory: players can join and play on while the GM is away. A table that nobody used for half a day is forgotten there; it comes back when the GM opens the game.

> [!NOTE]
> Being the GM of a table is tied to the browser that made it. Copy "the link for me" under Invite to be the GM elsewhere as well, or to keep a way back. Fog is applied on each player's device, so a player with developer tools could look behind it.

## Run it yourself

You need [Node](https://nodejs.org) to build it and [Bun](https://bun.sh) to run it.

```bash
npm install
npm run build    # the game, in dist/
npm start        # the server, on http://localhost:8000 (PORT, HOST and DIR can be set)
npm run dev      # or, to work on it: vite on http://localhost:5173, with the server behind it
```

### Put it online

One process serves the game, connects the tables and lets AI agents in. It has to be reached over HTTPS, and there may only be one of it, as it knows the tables in memory. On a Linux machine with systemd, such as a VM of [exe.dev](https://exe.dev):

```bash
sudo git clone https://github.com/hackdonalds/wyrdwood /opt/wyrdwood && cd /opt/wyrdwood
sudo npm ci && sudo npm run build
sudo cp server/wyrdwood.service /etc/systemd/system/ && sudo systemctl enable --now wyrdwood
```

After an update, build again and run `sudo systemctl restart wyrdwood`. Tables that are open connect again by themselves within seconds.

## Let Claude be the game master

<p align="center"><img src="docs/claude.jpg" alt="The code for Claude; an ambush that Claude stages while play goes on; the innkeeper speaks Turkish to one player" width="100%"></p>

Run the table from the Claude app on your phone, or be the GM yourself with Claude as your right hand: *"Two goblins ambush them at the bridge"*, *"Make it a stormy night"*, *"Let the innkeeper refuse, but nervously"*, *"Sculpt a stone golem with a lantern and put it by the well"*. Claude sees the board, takes pictures of it, and does whatever a game master can do by hand. What it tells is written in every language at the table.

1. Once: on claude.ai, open Settings, then Connectors, and add a custom connector with the address of the game and `/mcp` at the end. It works in the app on your phone too.
2. In the game, open the menu, then **Claude**, and tap **Let Claude in**. You get a code such as `K7QM-4XPD`.
3. Tell Claude: *"Join my Wyrdwood table with the code K7QM-4XPD."* It answers with the name of the table. Another code is another table.

A badge on the board shows whether Claude can reach the table and what it is doing. *Undo the last one* takes back what it did. A new code shuts out whoever had the old one.

- You can put the game away, or close it: switch from the browser to the Claude app on the same phone, and Claude goes on. Nobody has to be connected. When you come back, the board shows what it did.
- Four things need the game open on your device, as they are drawn or kept there: pictures of the board, your camera, new models, and your saved scenes. Without it, players also cannot pick up, search or throw things.
- The table has to be opened in the game again after half a day without use, or when the server was restarted.
- Claude does things at once. The board is saved to your scenes before another one opens; before it deletes something or removes a player it is told to check with you in the chat.
- Claude acts when you write to it. It does not listen in by itself: after a roll, or when a player says something, tell it to go on.

Any other agent that speaks MCP over HTTP works in the same way.

## Minis of your own

Turn a photo or drawing into a standing card. Crop it, rub parts away or take the background off with one tap. That happens on the device: a plain background goes at once, and for photos a small network ([Silueta](tools/cut/README.md), Apache 2.0) is fetched once, 34 MB.

## Languages

English, Turkish and Lithuanian. To add one, write `src/i18n/<code>.js` with the same keys as `tr.js` and add a line to `src/i18n/langs.js`. Agents pick the new language up by themselves. `npm test -- lang` finds texts that were missed or do not fit.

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
| `src/net.js` | The connection to the server. |
| `server/` | The server, on Bun: who sits where (`tables`), a table in memory (`board`), agents over MCP (`mcp`), what they can do (`spec`), how (`tools`, `undo`, `plan`), files from the web for them (`bring`), the built game (`site`). |
| `src/table/` | The rules that the game and the server share: minis, furniture that follows its house, turn order, cues, the story, voices. |
| `src/quality.js` | Trades detail for speed on slow phones. |
| `src/main.js` | Interface, touch input and table state. |
| `src/app.js`, `src/mods/` | Extension points, and one file per feature: scenes, turns, attacks and hit points (`fight`), fog that opens (`scout`), asked rolls (`checks`), arriving players (`welcome`), carrying and secrets (`hands`), fire, ice and lightning (`elements`), conditions, notes, ruler, own minis, tour. |
| `src/mods/agent.js` | An AI agent as the game sees it: the code, the badge, undo, and what needs a screen: pictures, models (`src/sculpt.js`), saved scenes. |
| `src/voice/` | Reading aloud and listening with what the device has, and moods in a text. |
| `src/mods/direct.js`, `src/mods/tv.js` | Direct mode, a layer over Play; and the screen that only watches. |
| `src/i18n/` | The languages. |
| `src/yule.js`, `src/chime.js`, `src/maps/tale.js` | Christmas: its props, its bells, and the story of its two maps. |
| `tests/` | Browser tests. `npm test` runs them all. |

**Sync.** A table is a random name plus the id of its GM, both in the invite link. An id is the hash of a secret that only one browser has. The server checks the secret and marks every message with the true id of its sender, so nobody can speak for another. Scene, time, weather and who controls which mini only count when they come from the GM, and every device ignores moves for a mini the sender does not control. The server keeps the board up to date from the same messages, and the GM's device sends it the whole state after every change. If an agent changed the table meanwhile, that wins, and the other version goes to the GM's scenes. See `server/tables.js`, `server/board.js`, and `receive` and `fromServer` in `src/main.js`.

**Adding a mini.** Run `node tools/shrink-minis.mjs in.glb public/minis/name.glb`, then add it to `KINDS` in `src/table/mini.js` and `KIND` in `server/plan.js` (so agents know it), with a 112 px picture in `src/thumbs`. Its first base is set in `src/bases.js`, its voice in `src/table/cast.js`.

</details>

## Credits

- **Sounds:** CC0 and public-domain recordings. Every recordist is listed in [`credits.json`](public/sound/credits.json) and in the game's settings.
- **Type:** [Almendra](src/fonts/almendra-OFL.txt) and Alegreya Sans, both under the SIL Open Font License.
- **Minis:** made with [Meshy](https://www.meshy.ai), except the snow golem, which was sculpted in code and Blender.
