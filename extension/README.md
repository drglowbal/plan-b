# Plan B sign-in button check

A tiny browser extension that puts a note under "Continue with …" and "Sign in with …" buttons, so you notice before a new account comes to depend on another one.

- No network access and no permissions beyond reading the page you are on.
- Stores nothing and sends nothing.
- About 40 lines of plain JavaScript in `content.js`: read it before you install it.

## Try it

- **Chrome or Edge:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick this folder.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on** and pick `manifest.json`.

Licensed AGPL-3.0, like the rest of Plan B.
