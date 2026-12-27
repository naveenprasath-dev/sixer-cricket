# Sixer Cricket

A free, open-source cricket game for the Mac. Bat, bowl and win the World Cup, fully offline.

![Batting](docs/batting.png)
![Bowling](docs/bowling.png)

- Matches of 2, 5, 10 or 20 overs, plus a three-round World Cup
- Eight teams, three difficulty levels, and day, sunset or night grounds
- Real rules: wides, no balls, free hits, LBW, catches, run-outs, super overs
- Pace and spin bowling with swing, turn and slower balls
- Crowd, bat, stumps, drums and music all synthesised in code, with spoken commentary

## Install

You need macOS 13 or later and Apple's command line tools (`xcode-select --install`).

    ./build.sh

This builds the app and installs it as `/Applications/Sixer Cricket.app`, replacing any earlier copy.
To try the game without building, open `game/index.html` in a browser.

## Controls

| Batting | |
|---|---|
| Arrow keys (hold) | Aim: up is straight, right is off side, left is leg side, down is behind |
| Space | Hit along the ground |
| D | Hit in the air |
| A | Defend |
| Space or R | Run, if you chose to call the runs |

| Bowling | |
|---|---|
| Arrow keys | Move the target |
| 1 to 4 | Choose the ball |
| F | Change the field |
| Space | Start the run-up, then again to release in the green |

P or Esc pauses. M, N and V switch sound, music and commentary.

## Code

There are no dependencies.

| File | What it does |
|---|---|
| `game/sim.js` | Rules, ball physics, fielding and computer players |
| `game/teams.js` | Teams and players |
| `game/audio.js` | All sound and commentary |
| `game/art.js` | 3D drawing on a 2D canvas |
| `game/game.js` | Screens, controls, cameras, scoreboard |
| `app/main.swift` | The Mac window and commentary voice |

See [CONTRIBUTING.md](CONTRIBUTING.md) to help. Player names are invented, and the game is not affiliated with any cricket board.

## License

[MIT](LICENSE)
