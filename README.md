# Gaggenheim

A micro-museum of Memes and Comic strips in Porto, Portugal.

[Visit the museum](https://gaggenheim.com/)

The public catalogue uses web copies of individual works. Copyright in each work remains with its respective owner. Keep receipts, correspondence, contact addresses and private acquisition records out of this repository.

## Editing the gallery

`public/collection.json` sets the display order. Each record points to `public/art/<id>.webp`. The two related editions of This Is Fine have separate entries. Keep unverified values null. A qualified date such as “by 2024” is a latest known bound, not an asserted publication year. The recorded date of purchase is used for acquisition. Print specifications can come from the corresponding artist edition. A numbered edition does not establish a particular copy number.

The browser needs no build step. Serve the public directory locally for layout work. Contact verification is available only on the production hostname. Run `node --test tests.mjs` to check the catalogue and exercise the server logic with simulated verification responses.

## Hosting

Deploy `worker.mjs` as the Cloudflare Worker `gaggenheim` with `public/` as Workers Static Assets bound to `ASSETS` and the Worker running first. The apex is canonical. The Worker redirects www to the apex. Preserve the encrypted `TURNSTILE_SECRET` and `CONTACT_EMAIL` bindings across deployments. The public Turnstile site key in the contact dialog must belong to the same widget. The Worker checks both hostname and action.

The GitHub repository tracks releases. Publishing a commit and deploying the Worker are separate steps.

