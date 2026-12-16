# Tests

End-to-end and unit tests for `index.html`, run in headless Chromium with a fake clock
(Playwright `page.clock`), so 1-minute and 10-minute learning steps and the 4 a.m. day
change are checked without waiting.

Run:

    npm i playwright @sparticuz/chromium
    node tests/tests.js .

`harness.js` expects Chromium at `/tmp/chromium` (unpacked by @sparticuz/chromium) and
Playwright under `/opt/node-tools`; change the two paths at the top for your machine.
Tests named "Android" run only against the Android app's `assets/www` folder.
