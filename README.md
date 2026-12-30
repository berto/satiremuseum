# Gaggenheim

A micro-museum of Memes and Comic strips in Porto, Portugal.

[Visit the museum](https://gaggenheim.com/)

The public catalogue uses web copies of individual works. Copyright in each work remains with its respective owner. Keep receipts, correspondence, contact addresses and private acquisition records out of this repository.

## Editing the gallery

`public/collection.json` sets the display order. Each record points to `public/art/<id>.webp`. The two-panel and six-panel editions of This Is Fine have separate entries. For artists with a public alias, put the artistic name first and the credited personal name in parentheses. Each work’s reference button counts its links automatically. Keep unverified values null. A qualified date such as “by 2024” is a latest known bound, not an asserted publication year. The recorded date of purchase is used for acquisition. Print specifications can come from the corresponding artist edition. A numbered edition does not establish a particular copy number.

Set `onDisplay` to `false` on a print to show “Not on display” beside its details in the gallery and artwork viewer. Leave the field absent for an unconfirmed status. The online image remains visible.

The browser needs no build step. When changing the catalogue or frontend assets, update the shared version query in the HTML for the script, stylesheet and favicon. The script passes that version through to the catalogue request. Serve the public directory locally for layout work. Contact verification is available only on the production hostname. Run `node --test tests.mjs` to check the catalogue and exercise the server logic with simulated verification responses.

## Hosting

Deploy `worker.mjs` as the Cloudflare Worker `gaggenheim` with `public/` as Workers Static Assets bound to `ASSETS` and the Worker running first. The apex is canonical. The Worker redirects www to the apex. Preserve the encrypted `TURNSTILE_SECRET` and `CONTACT_EMAIL` bindings across deployments. The public Turnstile site key in the contact dialog must belong to the same widget. The Worker checks both hostname and action.

The GitHub repository tracks releases. Publishing a commit and deploying the Worker are separate steps.
