# Open Gate Guild

Run **The Hearthbound Inn** with your friends: a shared parchment map of the Inn, a guild quest board, a living menu, and a tavern that fills with travelers who order, pay and rent rooms on their own. Every rule of the Hearthbound Inn item is built in: tiers, Embers, the absorption limit and overload, upgrades, basic and advanced facilities, residents and Hosts, magic items in the hearth, Legend milestones and the Hearth Ward.

The Inn runs on your PC and opens in its own Brave app window. Friends join from anywhere with an invite link.

## Install (Windows)

1. Download [`OpenGateGuild-Setup.exe`](https://github.com/noahhuston87-rgb/open-gate-guild/raw/main/downloads/OpenGateGuild-Setup.exe) and run it. No admin rights needed.
2. Open **Open Gate Guild** from the Start menu or desktop.
3. Click **Invite players** and send the link to your friends. They pick a name and walk in.

The first time you invite players, the app fetches Cloudflare's free tunnel helper (about 30 MB, no account needed). Keep the app open while people play.

Your Inn is saved in `%APPDATA%\OpenGateGuild`.

## What's inside

- **Inn map**: parchment floor plans the app draws itself, one waydoor per floor. Drag tokens, zoom and pan. The owner can edit the layout: add, move, resize and retype rooms.
- **Quest board**: anyone can pin a notice, take a job and mark it done.
- **Living menu**: food, drinks by tier and rooms, at the Hearthbound Inn's prices. Players' orders go on their tab.
- **Tavern floor**: open the doors and travelers arrive based on the region and district you choose. Each guest has a hand-drawn portrait, a race, a job and a purse to match. Hostile guests face the Hearth Ward.
- **Ledger**: tier, pools, feeding the hearth, upgrades, facilities, residents, magic items and a chronicle with chat.

## Run from source

```
npm install
npm start
```

Build the Windows installer (needs `makensis`): `node build/build-win.mjs`

## Credits

Guest portraits are hand-drawn (no AI) and used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), converted to ink and resized:

- [Lemur's Fantasy Portraits](https://jonaspeheim.itch.io/lemurs-portraits) by Jon Aspeheim
- [100 Human Faces](https://gatlingart.itch.io/100rpgfaces), [100 Elf Faces](https://gatlingart.itch.io/100elffaces) and 100 Dwarf Faces by [GatlingArt](https://gatlingart.itch.io/)

Fonts: Cinzel and Alegreya (SIL Open Font License). Full details in [CREDITS.md](CREDITS.md).
