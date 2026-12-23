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

## Maps made with ChatGPT, if you ask for them

Wyrdwood copies a request with the text you typed about the scene. You paste it in ChatGPT yourself and copy the answer back. Nothing is sent by Wyrdwood, and your board, players and notes are not in the request. OpenAI handles what you paste under its own terms.

## The AI helper, if you use it

This is off until a game master pairs a helper: a small service that they run themselves on Cloudflare. When you describe a scene, the text you type goes to that helper and on to OpenAI, with the ChatGPT account you signed in with. Your board, your players and your notes are not sent. OpenAI handles the text under its own terms.

The helper keeps your ChatGPT sign-in and email address, encrypted. Your phone keeps only the helper's address and a key to it. "Sign out of ChatGPT" removes the sign-in from the helper. Clearing this device does not, so sign out first.

## The website

The game is hosted on GitHub Pages. Like any web host, GitHub sees normal web requests: your IP address, your browser and the files it asked for. The invite key is not part of them.

## Deleting your data

Open the menu, choose "Privacy and your data", then "Clear everything on this device". This removes your scenes, name, settings and secret key, and you stop being the game master of your tables. It cannot be undone. Clearing this site's data in your browser does the same. Neither reaches copies on other players' devices or on relays.
