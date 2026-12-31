# Privacy

Wyrdwood has no accounts, no analytics, no adverts and no cookies. Its server keeps the tables that are in use in memory, and writes nothing to disk.

## What stays on your device

Your browser's storage for this site holds:

- your scenes, including a copy of a table you joined
- your name and your settings
- a random secret key that proves the table's game master is you, or that a mini is yours
- the names and ids of players who have been at your table, so you can see whose mini is whose

## What is sent when you invite players or join a table

Until you invite somebody, share the table on a TV or let Claude in, your table is not sent anywhere. After that, what happens at the table goes through the server the game came from to the others at the table: the scene, minis, dice rolls, names, spells, and what is told and said. It travels over HTTPS.

**The server** keeps a table in memory while it is in use, so that players and Claude can go on while the game master is away: the board, the notes and cues of the game master, the last lines of the story, the last rolls, and who is connected. It forgets the table when nobody used it for half a day, or when it is restarted. It writes nothing to disk. Whoever runs the server could see:

- the table, with the notes of the game master, and what is told and said there
- your internet (IP) address
- the secret of your browser, which it needs to check who you are

So play on a server of somebody you trust, or run your own.

**The invite link** names the table. Anyone who has it can read the table and join it, so share it only with your players. Letters to one player and what a mini finds are only sent to that player; a letter waits on the server until they are there. "The link for me" makes whoever opens it the game master: keep it to yourself.

## Pictures for minis of your own

Cropping, erasing and removing the background happen on your device; the picture you chose is sent nowhere for it. The finished card, or the 3D file, goes to the players at your table.

## Claude, if the game master lets it in

It is off until a game master makes a code. Whoever has the code can then see and change everything at that table through an AI agent such as Claude: the board, pictures of it, the private notes, the names of players, and what is told and said. That passes through the server on its way to Anthropic, or to whoever runs the agent, which handles it under its own terms. A new code, or "Turn off", ends it at once. Files that an agent is asked to turn into a mini are fetched by the server.

The microphone uses the speech recognition of your browser. Some browsers send the sound to their maker for that. Reading aloud uses the voices of your device; some of those work online.

## The website

Whoever hosts the game sees normal web requests: your IP address, your browser and the files it asked for.

## Deleting your data

Open the menu, choose "Privacy and your data", then "Clear everything on this device". This removes your scenes, name, settings and secret key, and you stop being the game master of your tables. It cannot be undone. Clearing this site's data in your browser does the same. Neither reaches copies on other players' devices.
