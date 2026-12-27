# SHADOW FRONT — Multiplayer Design

Implemented in v0.30. Up to four commanders per match, humans and AI in any mix of teams (co-op, versus, free for all).

## 1. Running it

- `pnpm online` builds the web app and starts the server, which serves the game and the lobby on one port (3000, or `PORT`).
  It prints the address for the local network. Windows may ask once to let Node.js through the firewall.
- Over the internet the server needs a public address: a rented server, port forwarding or a tunnel to port 3000.
- Development: `pnpm dev` and `pnpm dev:server`; Vite passes `/socket.io` on to port 3000.

## 2. Model: lockstep

- Every player's machine runs the whole simulation, AI commanders included, from the same seed.
- The server (`apps/server/src/rooms/match.ts`) does not run the game. It puts the players' orders in one order and hands them
  out in **turns**: one every 100 ms, two simulation ticks each. An order takes effect 100–200 ms after the click.
- `packages/game-ai/src/online.ts` builds the match from the room, carries out turns and computes the world hash.
- `apps/web/src/game/online.ts` is the connection; `GameController.updateOnline` plays the turns that have arrived.
- A slow or absent player never holds up the others. There is no pause, no game speed and no saving.

**Everything the simulation does must be deterministic.** No `Math.random`, no clock, and no `Math.sin/cos/atan2/hypot/pow`,
whose last digits differ between browsers: use `game-data/det.ts` (a test checks this). Nothing outside `World.issue` and
`applyOrder` may change the world. Every 50 turns the machines send a hash; if they differ, all players are told.

## 3. Room lifecycle

LOBBY → (all ready, host starts) → IN-MATCH → (everyone has seen the end) → LOBBY

Settings (`RoomSettings`): map, size, random seed and sea, mission, credits, unit limit, ore trucks, weather, time of day, waves.
Changing them takes back everyone's "ready". Custom maps and the campaign are offline only.

## 4. Socket.IO namespace `/lobby`

| Client → Server | Payload | Effect |
| --- | --- | --- |
| `room:create` | `{ name, playerName, faction, isPrivate, password? }` | opens a room, caller becomes host |
| `room:join` | `{ roomId, playerName, faction, password? }` | joins if not full |
| `room:leave` / `room:list` | — | leaves (host migrates) / public rooms |
| `player:ready` / `player:faction` / `player:team` | `{ ready }` / `{ faction }` / `{ team }` | own seat |
| `room:settings`, `room:addBot`, `room:updateBot`, `room:removeBot`, `room:kick`, `room:start` | | host only |
| `match:loaded`, `match:orders`, `match:hash`, `match:over` | | during a match, no reply |

| `chat` / `match:mark` | `{ text, team }` / `{ x, y, kind }` | passed on to the room or the team, no reply |

Chat and marks (`look`, `attack`, `help`) go past the turns: the simulation does not know them. Ten per five seconds and player.

Server → Client: `chat`, `match:mark`, `hello`, `room:state`, `room:kicked`, `match:start`, `match:turn`, `match:desync`.

## 5. Reconnection

A tab has a secret token in `sessionStorage`. When it connects again it gets `match:start` with all turns so far and plays the
missed ones at full speed; after a reload it does so from the start of the match. After 10 s without a connection, or when a
player leaves, the server gives the seat to the computer (order `seat`), and gives it back on return. A room nobody is connected
to waits two minutes, then closes.

## 6. Security

- The server sets the player of every order itself, checks its shape and limits the rate; `World.issue` checks the rules.
- As in every lockstep game each machine knows the whole world: a modified client could look through the fog of war. Fine
  among friends; ranked play would need an authoritative server.

## 7. Tests

`apps/server/src/rooms/*.test.ts` (rooms, turns, lost connections) and `packages/game-ai/src/online.test.ts` (three machines play the
same match with players and AI, one away for a while, one joining late, and end up identical).
