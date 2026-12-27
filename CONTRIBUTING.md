# Contributing

Bug reports, ideas and pull requests are welcome.

1. Edit the files in `game/` and reload `game/index.html` in a browser to see the change.
2. Run `node test/test.js`. It plays hundreds of matches, checks the scorebook, and prints scoring rates so you can see how a change affects balance.
3. With Google Chrome installed, `test/shots.sh OUTPUT_DIR` saves pictures of each screen. Its `flow` scene plays a whole match by keyboard; every line should say PASS.

Please keep these in mind:

- No real player names, team logos or sponsor marks.
- Only add art or sound you made yourself or that has a compatible license.
- Keep `sim.js` free of drawing and sound, so it can be tested alone.

Good first ideas: left-handed batters, more fields, replays, new teams, two-player mode, game controller support.
