# Privacy

Wyrdwood has no accounts, no analytics, no adverts and no cookies. Nobody runs a server that collects your scenes.

## What stays on your device

Your browser's storage for this site holds:

- your scenes, including a copy of a table you joined
- your name, your settings and the relays you use
- a random secret key that proves the table's game master is you, or that a mini is yours
- the names and public keys of players who have been at your table, so you can see whose mini is whose

## What is sent when you invite players or join a table

Until you invite somebody, your table is not sent anywhere. After that, the table travels through public relays: servers run by other people that pass messages on. The scene, minis, dice rolls, names and spells are encrypted before they leave your device.

**A relay cannot read the content, but it can see:**

- your internet (IP) address
- your random public key; it holds no name, but it stays the same between games on the same device
- a tag that shows which messages belong to the same table
- when messages are sent, and how big they are

The game master's latest scene is left on the relays, encrypted, so late players can load it. Relays decide themselves how long they keep it, and we cannot make them delete it.

**The key is in the invite link**, after the `#`. Browsers do not send that part to websites. Anyone who has the link can read the table and join it, so share it only with your players. Removing a player makes a new key and a new link; what the removed player already received stays with them.

## Pictures for minis of your own

Cropping, erasing and removing the background happen on your device; the picture you chose is sent nowhere for it. The finished card goes to the players at your table, encrypted like the scene.

## The AI helper, if the game master connects one

It is off until a game master connects an AI service of their own. From then on the game master's device sends that service what is asked, the board, the private notes, and what is told and said at the table, so that it can act and translate. Requests go straight from that device to the service; no server of Wyrdwood is in between. Names of players are taken out before anything is sent. The service handles what it gets under its own terms.

The key to the service is kept on the game master's device, encrypted. It is not part of the table, of scene files or of invite links. "Disconnect" removes it.

Players: what you say with "Say something" or to a mini goes through the game master's AI in the same way, so it can appear in everybody's language.

The microphone uses the speech recognition of your browser. Some browsers send the sound to their maker for that. Reading aloud uses the voices of your device; some of those work online. If the game master connects ElevenLabs or Fish Audio, what characters and the narrator say is sent there from the game master's device to be spoken, under the terms of that service. The key stays on that device, encrypted. What players type and letters to single players are not sent there.

## The Claude app, if the game master connects it

It is off until a game master enters the address of a connector, a small server that somebody runs on Cloudflare. From then on that connector passes on what Claude asks for and what the game answers: the board, pictures of it, the private notes, and what is told and said at the table. These pass through it outside the encryption of the table, on their way to Anthropic, which handles them under its own terms. Names of players are taken out first.

The connector keeps the list of tools and hashes of the keys Claude was given, and nothing of the board. "Disconnect" makes those keys useless at once if the connector can be reached. Files that Claude is asked to turn into a mini are fetched by the connector, so the site they come from does not see your address.

## The website

The game is hosted on GitHub Pages. Like any web host, GitHub sees normal web requests: your IP address, your browser and the files it asked for. The invite key is not part of them.

## Deleting your data

Open the menu, choose "Privacy and your data", then "Clear everything on this device". This removes your scenes, name, settings and secret key, and you stop being the game master of your tables. It cannot be undone. Clearing this site's data in your browser does the same. Neither reaches copies on other players' devices or on relays.
