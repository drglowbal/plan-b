# Contributing to Plan B

Thanks for helping people keep their accounts.

## Add or fix a recovery fact

Each entry in `src/data/recovery.ts` answers one question: *if you lose access to your email, how do you get back into this service?*

- **Use the service's own help pages only.** No forums, blogs or personal stories. Link every claim in `sources`.
- **Say only what the page says.** If it doesn't say, use `'unknown'`. Never guess `'no'`.
- `phone`: a phone number, trusted device or other self-service method gets you in without the inbox.
- `codes`: recovery codes, a recovery key or backup codes.
- `human`: an ID check, video selfie or support review can restore access.
- `limit`: what the service says it cannot do, in plain words.
- Set `checked` to the month you read the page (`YYYY-MM`).

Run `npm test` before you send a pull request. The tests check that every fact has a source.

## Never include

- Real email addresses, names, phone numbers, screenshots of your inbox or any other personal data.
- Real mail exports. Use `scripts/make-sample-mbox.mjs` for test data.
- Analytics, trackers or any code that sends data off the device.

## Other changes

Open an issue first for anything larger than a fix, so we can agree on the approach.
