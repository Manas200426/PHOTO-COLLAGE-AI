# Putting the app on Google Play

The plan is a Trusted Web Activity: a small Android package that opens the hosted web app full screen. It needs no changes to the code and no new packages. Rules below were checked on 30 December 2026.

## Only you can do these
1. **Open a Google Play developer account** (one-time US$25, with identity checks).
2. **Host the app over HTTPS** at the top of its own address, for example on Netlify or Cloudflare Pages. Build command `npm run build`, output folder `dist`. This makes the app public. GitHub Pages project sites do not work here, because Android looks for a file at the top of the domain.
3. **Fill in the privacy page**: the date and a contact email in `public/privacy.html`.
4. **Make the package** at https://www.pwabuilder.com: enter your site address, choose Android, and pick a package ID such as `com.yourname.smartcollage`. The ID can never be changed. Keep the signing key file and its passwords somewhere safe.
5. **Link the site and the app**: put the `assetlinks.json` you get from PWABuilder at `public/.well-known/assetlinks.json` and deploy again. Add the SHA-256 fingerprint from Play Console (App integrity, app signing) to the same file, or the app will show a browser address bar.
6. **Upload to Play Console** and complete the listing with `store/listing.md`, the data safety form and the content rating.
7. **Run a closed test.** Personal accounts created after 13 November 2023 need at least 12 testers opted in for 14 days in a row before applying for production. Review then usually takes a week or less.

## Check before you apply
- Install on a real Android phone and try 9 large photos, both downloads, swapping and dragging.
- Turn on flight mode and open the app again.
- Models and libraries are by Google (MediaPipe, Apache 2.0). Keep their licence notices if you list them.

## Sources
- Testing rule: https://support.google.com/googleplay/android-developer/answer/14151465
- Graphics sizes: https://support.google.com/googleplay/android-developer/answer/9866151
- Listing claims: https://support.google.com/googleplay/android-developer/answer/9898842
