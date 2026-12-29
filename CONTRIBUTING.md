# Contributing

Bug reports, fixes and new ideas are welcome.

1. Fork the repository and run `npm install`, then `npm start`.
2. Make the change, and add a test in `tests/app.test.mjs` if it alters a date or a converted file.
3. Run `npm test`. It opens the app in Chrome. Set `CHROME=/path/to/chrome` if it is not found.
4. Open a pull request that says what changed and why.

## Never add a real programme

Issues, pull requests and their history are public. Make a small invented file instead. `scripts/make-samples.mjs` shows how the sample programmes are written, and `.gitignore` blocks other `.xer` and `.mpp` files.

## Licence

Your change is published under the licence of the file it touches: MIT, or LGPL-2.1-or-later for `src/readers/mpp.js`.
