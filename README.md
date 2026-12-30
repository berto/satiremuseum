# Gaggenheim

A micro-museum of Memes and Comics located in Porto, Portugal.

[Visit the museum](https://gaggenheim.com/)

The public catalogue uses web copies of individual works. Copyright belongs to the original art creators. The xkcd comics are attributed to Randall Munroe (CC BY-NC 2.5); each entry links to the original comic and licence. Keep receipts, correspondence, contact addresses and private acquisition records out of this repository.

## Editing the gallery

`public/collection.json` contains the catalogue. The default gallery order is by artistic author, then title. The filter-icon button opens the combined Sort and filters panel, which also offers title, author then publication date, and acquisition newest/oldest, and displays the current number of matching works at its bottom. Each record points to `public/art/<id>.webp`. The two-panel and six-panel editions of This Is Fine have separate entries. For artists with a public alias, put the artistic name first and the credited personal name in parentheses. Each work’s reference button counts its links automatically. Keep unverified values null. A qualified date such as “by 2024” is a latest known bound, not an asserted publication year. The caption displays the compact grey confirmed year, or Unknown if only qualified evidence exists, with that qualification in its tooltip and accessible text. Store links use explicit purchase labels only when an offer is confirmed; exact Wayback captures can be linked when the historical listing is no longer available. The recorded date of purchase is used for acquisition, stored as ISO YYYY-MM-DD when confirmed; only the year is displayed. The `published` field records an exact original publication date where verified; otherwise the year is used for sorting. Unknown dates sort last and no dates are invented. Print specifications can come from the corresponding artist edition. A numbered edition does not establish a particular copy number.

Set `onDisplay` to `false` on a print to show a muted red “Not on display” tag beside its details in the gallery. Leave the field absent for an unconfirmed status. The online image remains visible.

The browser needs no build step. When changing the catalogue or frontend assets, update the shared version query in the HTML for the script, stylesheet and favicon. The script passes that version through to the catalogue request. Serve the public directory locally for layout work. Contact verification is available only on the production hostname. Run `node --test tests.mjs` to check the catalogue and exercise the server logic with simulated verification responses.

## Hosting

Deploy `worker.mjs` as the Cloudflare Worker `gaggenheim` with `public/` as Workers Static Assets bound to `ASSETS` and the Worker running first. The apex is canonical. The Worker redirects www to the apex. Preserve the encrypted `TURNSTILE_SECRET` and `CONTACT_EMAIL` bindings across deployments. The public Turnstile site key in the contact dialog must belong to the same widget. The Worker checks both hostname and action.

The GitHub repository tracks releases. Publishing a commit and deploying the Worker are separate steps.
