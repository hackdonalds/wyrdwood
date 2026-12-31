# Changelog

## 4.0.0

Wyrdwood has a server of its own. It hands out the game, connects the people at a table, and lets AI agents in. Boards, scenes and minis are saved in your browser; the server keeps the tables that are in use in memory. Tables and invite links of earlier versions do not carry over; scenes saved to a file do.

- **No more relays.** One connection to one server, so joining is quick and it is clear when the line is down.
- **Claude joins with a code.** Add the game to Claude once, then tell it the code of a table. Tables have names, Claude says which one it is at, and a badge shows what it is doing. No more connector of your own, no sign-in.
- **Your 3D minis for everyone.** Players see them in 3D, not as a card.
- **Claude plays on without you.** Put the game away and switch to the Claude app on the same phone: the table goes on, also when nobody is connected. When you come back you see what happened.
- **Nobody waits for the game master.** Somebody who joins while they are away gets the board from the server.
- **Game master on two devices**, with a link only you should have.
- Letters and secrets that are found only travel to the player they are for.
- A letter that arrives, and "Answer as …", can be tapped.
- **Gone:** the built-in AI helper, voices of ElevenLabs and Fish Audio, translation of what people type, figures that answer by themselves, and changing the invite link. A removed player can come back with the link.

## 2.17.0

- **Be the game master from the Claude app.** Connect it under Claude app in the menu, and tell Claude on your phone what should happen. It sees the board, moves the camera, and does all that the AI helper can. It needs a connector of your own, in `mcp/`.
- **Models by Claude.** It sculpts minis out of simple shapes, or makes them from a .glb file or picture on the web.

## 2.16.2

- **The AI helper has a hand for sound.** It plays effects, several at once if that fits, sets and changes the music, and knows which track is playing. "Quieter" makes the music quieter; before, it could stop it.
- A step the helper gets wrong is marked as failed and no longer keeps turning.

## 2.16.1

- **Snow lies better on minis.** It stays off what is white already (beards, fur, the snow golem) and off faces, has a softer edge, and only rests on what really faces up. The colour of a base shows through it again.

## 2.16.0

- **Three new minis:** a sorceress, Santa Claus, and Rudolph with his red nose. The AI helper can place them too, and they have voices of their own.
- **The queen has lost her beard.** The white of her hair had run over her cheeks and chin.

## 2.15.0

- **A soundtrack.** Fourteen tracks for the game master to choose from, under Sounds in Direct and in Tools. A new track always blends in over five seconds, also when you change your mind half way, and a track goes round into its own beginning. "Follow the game" picks by itself: a fight, a storm, the night, the tavern.
- **A board of sound effects.** Tap as many as you like; they sound on top of each other.
- **Choose what plays them:** every device, only the TV, or only yours. That helps when everybody sits in one room.
- **Cues bring music**, or silence, and may have a **title card**, both in the cue editor. The Christmas story has a score of its own.
- **More to hear in play:** steps, bows, splashes, beasts, healing, and better takes of what was there.
- The AI helper chooses music, too. The music that was made on the device is gone.

## 2.14.0

- **An open door shows the room behind it**: its floor, walls and furniture, and whoever is inside, instead of a dark panel. Rooms of joined houses are seen through as well. Shut the door and the room is hidden again.
- **On the Home Screen of an iPhone or iPad** the game fills the screen again after a visit to another app, without a bare strip at the top.

## 2.13.0

- **Pins.** In Direct, tap the pin button and then the board to put a cue there. A tap on a pin plays its cue, holding it changes it. Only the game master sees pins.
- **A cue brings everybody to its place**, seen from the side and distance at which you set it. A cue on a mini goes to that mini.
- **Cues stay in their own scene.** To go somewhere else, open the scene under Tools, Scenes; it has cues of its own. This replaces cues that opened another scene.
- **Drag panels down to close them:** sheets, the notes, the tools and the AI panel. Dragging down the panel of a mini lets go of it.
- In Direct nothing lies on top of anything else any more: the remote steps aside for the tools and the sky, and Tools leaves out what is in the bar already.

## 2.12.0

- **Everybody to my view.** The eye in Direct brings every player, and the TV, to what you see: the same place, angle, distance and storey. After that they look around freely again.
- **The AI helper knows your cues.** It plays them as written, writes and changes them, and leads towards the next one without giving it away. It asks you before a cue opens another scene.
- **The AI helper can make every device quiet**, direct the TV, bring everybody to your view, and offer the ready-made maps.
- **Title and Story changed places** for the game master: Title is under Tools, Story is beside the moods in the weather menu. Players find Story under Tools as before.

## 2.11.0

For the game master who is telling a story. Play and Build are as they were.

- **Direct**, the clapperboard beside Play and Build. A remote plays the next cue with one tap; the arrows look ahead, holding it opens the list, and the square stops words and sounds on every device.
- **Notes beside the board**, at the step that belongs to the next cue.
- **The heroes in a row**: tap to go there, hold to damage or heal. A dimmed one is not connected. Whisper, under the three dots of a hero, sends a letter to that player alone.
- **Cues have a place.** They are marked on the board, and when a hero comes near, the remote offers the cue. Nothing plays by itself.
- **Cues can open another scene**, for everybody and with its title, or go back to one as it was left. The Christmas story uses them.
- **On a TV**: a link for a device that only watches. It shows what players see, and you move its camera, let it wander, or keep it dark. Under Tools and Players.

## 2.10.1

- **Minis stand on the snow.** Their bases no longer sink into it.
- **A new Christmas tree and a new snowman**, modelled instead of put together from cards: boughs with snow on them, baubles, a proper star; a carrot, a knitted scarf, mittens, and a top hat or a woollen one.
- **The tabs above the props scroll** on narrow screens, and the picked one stays in sight.

## 2.10.0

Christmas at the table.

- **The Silent Bell**, a story for about two hours with the family, in English, Turkish and Lithuanian. Pick **Christmas village** under New scene, and later **Frost Queen's hall**. The game master gets notes, things to find and cues with them.
- **Cues**, under Tools: one tap plays a prepared moment for everybody, with a title, words read aloud, a sound and a sky. Write your own, too. Players cannot read ahead.
- **A Christmas mood** with snow and warm windows. "Music that follows the game" plays carols in it.
- **For your own maps:** a lit Christmas tree, presents, a snowman, a sleigh and a wreath, under Outside. Bells from the chapel and from a sleigh.

## 2.9.1

Lighter on phones, with the same picture.

- **Even on fast screens.** Screens of 120 Hz get a steady 60 pictures a second, which halves the work. After half a minute without a touch the board idles at 15 instead of 30, and wakes at the first touch.
- **Less to draw.** Houses and trees keep their shadow while minis walk and dice roll, and flat ground takes far fewer triangles.
- **A camera with some weight.** A swipe glides to a stop, and the mouse wheel eases in and out. With reduced motion set on the device it stops at once, as before.
- **A smaller start.** The AI helper, the ready-made maps and the QR code are fetched when they are needed.
- Choosing "My own table" is remembered at the tap, even if the page is closed right after.

## 2.9.0

A world that answers. There are no new menus: you do things by touching the board.

- **Stand behind your mini.** Zoom in on it as far as it goes. Drag to look around, tap to walk, and zoom out to be back above the board.
- **Pick things up.** With your mini picked, tap a stool, a keg, a crate or anything else that is light, and it walks over and takes it. What it carries hangs on its panel: drag it, or tap it, onto the ground to put it down, further away to throw it, or onto somebody to hand it over. Fragile things break when thrown.
- **Search and break.** Tap a chest or a shelf to search it, with a roll. Attack a thing to smash it.
- **Secrets.** In Build the game master hides something in any object, with a number to reach or without. Only the game master's device knows, and only the finder reads it.
- **Fire, ice and lightning act on the board.** Fire jumps between trees, hedges, fences and houses, and leaves stumps, ashes and ruins. Rain and ice put it out. Ice makes a river walkable until fire melts it. Lightning runs through water to whoever stands in it. **One Undo brings back everything a fire took**, and a burned house is rebuilt when you pick a style for it.
- **The world takes notice.** Grass parts around minis, water splashes and rings, wet feet and rain leave footprints, townspeople look at heroes who come near, cats make room, and birds flee from fire and thunder.

## 2.8.0

**Fights**

- **Attack has a result.** Pick a target and one card holds the d20, the damage and advantage; every mini remembers its own. The GM says with one tap whether it hits, and the blow, the hit points and the number over the mini follow on every screen. "Only show it" plays the blow without dice, as before.
- Misses are dodged, critical hits knock harder, and whoever drops to 0 falls over, base and all.
- Rangers shoot, priests cast light, dragons breathe fire, beasts pounce, and anybody else throws a knife at a target out of reach. Ghosts float, trolls stomp, wolves bound.
- **Hit points by number:** tap the health bar, type, and choose Damage, Heal or Set. Hold − or + to keep counting. With a spell area picked, Damage goes to everyone in it.
- The bar of a fight shows who comes next and how they are doing. On your turn the camera goes to your mini and picks it, you hear one turn ahead that you are next, and the screen stays on.

**Players**

- You start at your own mini, and a portrait at the top right brings you back to it. When a player joins, the GM gets a slip to hand over a mini with one tap.
- **Back to the table without the link:** the game offers the table you last played at, and Settings lists the last ones.
- **Ask**, under Tools: the GM asks for a roll, with or without a number to reach, and gets all results together. **Rolls** lists what was thrown. A single d20 can have advantage or disadvantage.
- **Fog can open by itself** as the heroes walk; walls and houses stop the view.

**Picture**

- Minis are lit properly, stand out from the ground at any hour, and show through roofs and trees as hatching when they are yours or picked.
- Opened houses are warm at night. Crystals, cauldrons and spells light the ground in their own colour, and fires glow deeper.
- Rivers run on into the haze instead of ending in sand, and show woods, moon and lamplight. Leaves and grass have softer edges, shade is no longer black, and rain does not smear in front of the camera.

**Controls**

- Tools, spells and what you can do with a house are all in sight on a phone; rows that go on fade at the edge. The buttons of a mini have names. Settings open one section at a time.
- Slide two fingers up or down to look from lower or higher.
- On a computer the controls are larger, sheets open beside the board, and buttons answer to the mouse.
- Removing a mini can be undone.
- Music that follows the game, made on your device. It is off until you turn it on under Sound and camera.
- Fixed: the board turned white for a moment when the AI helper made an attack.
- Fixed: a miss by the AI helper looked like a hit, and players were announced before they had typed their name.

## 2.7.2

- The frame of a house lies at its base, and so do the arrows. Height stands at the top of the wall that faces you and Roof on the ridge, both upright. New pictures show what each one does.

## 2.7.1

- The handles of a house belong to it now: they lie and stand in the same space, each arrow in the middle of its wall and along the way it pulls, joined by a fine frame along the top of the walls.

## 2.7.0

- **Fish Audio voices**, next to ElevenLabs. Pick the service under Voices in the menu and enter your key. It has a free model, which takes 10 to 15 seconds before it speaks, and Turkish and Lithuanian voices.
- Each character keeps one voice for each service, so you can switch back and forth.

## 2.6.2

- Conditions open as a low panel: the mini stays in sight, and you see every effect as you tap.

## 2.6.1

- **Your own** is the first button among the minis and stays in sight while you scroll. Your own minis come right after it, the newest first.

## 2.6.0

- **Clean up pictures for your own minis.** Crop them, rub parts away, bring them back, or tap a patch of colour to take it off. Two fingers zoom in, and every step can be undone.
- **Remove the background with one tap.** A plain background goes at once. For photos the game fetches what it needs once (34 MB); it works on your device, so your pictures are sent nowhere for it.

## 2.5.0

- **Voices from ElevenLabs.** The game master enters a key under **Voices** in the menu, and characters and the narrator speak with lifelike voices, in every language at the table. Players hear them on their own devices and need nothing. Each character keeps one voice, which you can pick.
- Without a key, without credits or when it takes too long, each device speaks with its own voice.
- The voices that had to be downloaded are gone, and are taken off your device.

## 2.4.0

- **Moods you can hear.** Anger, fear, joy, surprise, shouting and the others are several times stronger in the English voices. If you have the voices already, tap **Update the voices** (13 MB).

## 2.3.1

- The AI helper keeps the voice you gave a character, unless you ask for another one.
- Speech bubbles are short, scroll along, and never cover the face of whoever speaks.

## 2.3.0

- **Moods in the text:** "[angry] Get out! [whispering] They are listening." A mood holds until the next one, so it can change within a line. Type it, or tap a mood and it goes where your cursor is. Sighs, coughs, crying, screams, humming and sniffing work as well. Players hear them and never see the marks.

## 2.2.1

- You pick the mood when you let a character speak: angry, afraid, merry and ten more, and hear it before you send it.

## 2.2.0

- **Better voices for English.** Twelve people who can be angry, afraid, merry, sad or weary, laugh and shout. They are made on your own device: free, private, and without internet after one download of 21 MB. You find them in the menu, in the story and with every character.
- The AI helper picks from thirteen moods when it lets somebody speak, and you pick who gives a character its voice.
- Turkish and Lithuanian keep the voices of the device.

## 2.1.0

- **Conditions show on the minis.** A frozen one stands in a block of ice, a burning one is in flames, a stunned one sees stars, a restrained one is in chains; every condition has its own look.
- **Frozen** takes the place of Prone. Minis that were prone are frozen now.
- **Invisible** minis are hidden from other players. The GM and their own player see them as if made of glass.

## 2.0.2

- Making maps with ChatGPT by copy and paste is gone. An AI helper connected through OpenRouter or another service does that and everything else.

## 2.0.1

- **Connecting OpenRouter works again when the way back goes wrong.** The game now recognises you when you return, and says what is missing: the sign-in, the key or credit.
- Every connection is tested before it is called ready.

## 2.0.0

Wyrdwood has an AI helper of its own, and speaks your language.

- **A helper that works in the background.** Tap the ember, say or type what should happen, and go on playing. The ember shows how far it is; a tap on it shows every step. It builds and changes the board, moves and plays the monsters, rolls real dice, keeps the turns, sets the sky, tells the story, writes letters and clues, keeps your notes and looks things up in what happened so far. Everything it did can be taken back with one tap. It only asks first before it replaces the board, deletes a scene, takes a player off the table or changes the link.
- **Hold the ember and speak.** It starts when you let go. "This" and "here" are what you have picked, and the suggestions fit the moment.
- **Monsters take their turns with one tap,** or all by themselves if you like.
- **Ask for a roll** ("everyone rolls Perception"): a button appears for the players, and the story goes on from what they rolled.
- **New maps draw themselves** on a small sketch while you play on. A photo or a sketch of yours can become a map too.
- **Everyone in their own language.** English, Turkish and Lithuanian: buttons and menus follow the phone, and what is told, said, written or named at the table appears for each player in their own language. Nobody translates by hand.
- **Minis speak.** You decide who they are, how they talk and how they sound; they speak over their heads with the voices of the device, each in the language of the listener. If you like, they answer by themselves when a player talks to them.
- **Story:** narration, letters and clues (also for one player only), and a book of everything told so far. Players can talk to each other and to the minis, by typing or by voice.
- **Players may have a helper as well**, if the GM allows it. It can do no more than the player could.
- Works with OpenRouter (one tap to connect) or any service that speaks OpenAI's chat format. No server of ours is in between; the key stays on your device, encrypted. Without an AI everything else works as before, and a new map can still be made with ChatGPT by copy and paste.
- **Nineteen new minis:** ranger, rogue, dwarf, priest, bard, farmer, villager, innkeeper, merchant, guard, queen, orc, ghost, wolf, giant spider, bear, troll, dragon and a snow golem. They live in the ready-made maps too, and the AI casts them.
- Safer: only the game's own code can run in the page, and names of players are never treated as markup.

## 1.1.1

- Tests no longer fail on slow machines, so 1.1 can go live. The game itself is the same as 1.1.0.

## 1.1.0

- Ready-made maps: a dungeon, a forest camp, a market town, a harbour, a castle and a roadside inn.
- Scenes: keep several boards, switch between them during play, and save or open them as files.
- Remove a player, or change the invite link. The others follow by themselves.
- Turn order with rounds, and conditions on minis.
- Hidden rolls and private notes for the game master.
- A ruler, straight or along the walkable way, that everyone sees. Dragging a mini shows how far it went.
- Exact spell sizes in feet, a cube, and a list of who is hit.
- Your own minis, from a picture or a 3D file.
- A short tour for game masters and players.
- Easier to use for everyone: keyboard control of the board, names for screen readers, better contrast.
- Works without a connection after the first visit, and installs like an app.
- Play has one Tools button for fog, scenes, turns, notes and the ruler.
- A clear message when a device cannot show the 3D board, or when the game cannot be loaded.
- A lost picture comes back by itself, with the scene saved; if it does not, there is a Reload button.
- Picture quality: Automatic, Best or Light.
- A warning when the scene cannot be saved on this device.
- A privacy page in the menu, and a button to clear everything on this device.
- `npm test` runs every suite, and every change is tested before it goes live.

## 1.0.0

- Build by drawing: houses in five styles up to four storeys, rooms, walls, fences, hedges, rivers, paths and trees. Doors, bridges, gates and furniture place themselves.
- Four kinds of mini with bases, hit points and owners; the game master decides who plays which mini.
- Real 3D dice that everybody at the table sees roll.
- Spell areas, attacks, doors and lamps that anyone can use, and fog of war for the game master.
- Time of day, seasons, weather and moods, with sound and music.
- Invite players with a link or a QR code. Everything is sent encrypted through public relays; there are no accounts.
- Made for phones, upright or sideways.
