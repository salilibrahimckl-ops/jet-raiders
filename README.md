# Jet Raiders

A 2D jetpack shooter with online multiplayer. It runs on Android (APK), on iPhone (opened in Safari and added to the home screen) and in any browser.

**What's in it**
- 6 maps: Sunset Canyon, Frost Peak (falling snow), Jungle Ruins, Neon City (rain), Moon Base (low gravity), Coral Beach
- 12 outfits (Trooper, Ninja, Astro, Pirate, Robot, Cowboy, Viking, Royal, Chef, Shades, Cap, Gasmask) and 10 suit colours
- 5 modes: Deathmatch, Survival (limited lives), Team Deathmatch, Team Survival, Capture the Flag
- 7 weapons: Pistol, Storm SMG, Ranger AR, Thunder SG (shotgun), Photon (laser), Longshot (sniper, zooms the camera out), Boomer RL (rocket). You carry 2 weapons at a time, plus 3 grenades
- Bots in 3 skill levels, from 0 to 11 per match
- Up to 12 players per match

## Controls
| Phone | Keyboard + mouse |
|---|---|
| Left stick moves; push it up to fly | A / D to move, W or Space to fly |
| Right stick aims; push it to the edge to shoot | Aim with the mouse, click to shoot |
| Tap a weapon box to switch weapons | Q, 1 / 2 or the mouse wheel |
| 💣 grenade, ↻ reload, TAKE picks up a weapon | G, R, E |
| ☰ shows the scores | Hold Tab |

## Online play: two ways to connect
1. **Phone hosts (direct)** is free and has the lowest lag. The host's phone runs the match and the other players connect straight to it over WebRTC. If two phones can't link up directly, a free public relay is used automatically. The host needs a reasonably good connection, because all the match traffic goes through the host's phone.
2. **Cloud server** is for when direct connection fails, for example on some mobile networks. Deploy `server/` (see below) and enter its address in **Settings**.

Players type the 4-letter room code. Everyone has to pick the same connection type as the host.

### How lag is kept low
- **Your own movement and shots never wait for the network.** Your phone moves you and shows your bullets the moment you press.
- **The host decides who got hit and keeps the score**, so everyone sees the same result.
- **Other players' movement is smoothed out** about 0.1 s behind live, so they glide instead of jumping around.
- Phone-host matches send data player to player. Messages that arrive late or get lost are skipped, so they never hold up newer ones.

It will still never be completely lag-free over the internet. With friends nearby it should feel close to playing on the same wifi.

## Build the Android APK (all from your phone)
1. Make a new GitHub repository and upload every file and folder in this project, keeping the folder structure. The `.github` folder is needed.
2. GitHub then builds the APK automatically. You can follow it in the **Actions** tab ("Build Android APK"); it takes about 6–8 minutes.
3. Open **Releases** in your repository and download **JetRaiders.apk**. Install it, allowing installs from your browser when Android asks.

Each time you change a file and save to `main`, a new build appears.

## iPhone (free, no App Store)
1. In the repository go to **Settings → Pages → Source** and choose **GitHub Actions**.
2. The "Publish web version" workflow runs and gives you a link like `https://<you>.github.io/<repo>/`.
3. Open that link in **Safari** on the iPhone, tap **Share → Add to Home Screen**, then open Jet Raiders from its icon. It runs full screen.

iPhone players can join Android players' rooms and the other way round.

## Cloud server (optional)
The cloud server is `server/server.js` and needs no extra packages. On render.com: **New → Blueprint →** pick this repo (it reads `render.yaml`). You get an address like `jet-raiders.onrender.com`; enter it in the game's Settings on every phone.

Free Render servers go to sleep. The first connection after a while can take about a minute to wake the server; after that it's fast. Players far from Render's region will have more lag than with Phone hosts.

The cloud server also serves the game itself, so opening its address in a browser lets you play straight away.

## Run locally
`node server/server.js`, then open http://localhost:8080
