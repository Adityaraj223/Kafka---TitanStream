# Kafka - TitanStream

The hosted playground replays messages captured from the Java broker. The recording, protocol inspector, guided tour, fonts and diagrams ship as static files. No credentials or environment variables are required.

## Deploy to Vercel

For a one-time deployment, upload the prebuilt `share/Kafka-TitanStream-Vercel.zip` to [Vercel Drop](https://vercel.com/drop). The archive has an `index.html` at its root. To recreate it after a build, zip the contents of `out/`.

Import your repository into Vercel. Select `dashboard` as the Root Directory if the repository contains the full Java project, or leave it at `.` if the repository contains only this dashboard. Deploy using the settings in [vercel.json](vercel.json). It selects the Other preset, builds with Node.js 22 and publishes `out/`.

For a CLI preview deployment, run `vercel deploy` from the directory containing this README. The main page is at `/`. The standalone offline copy is available at `/TitanStream-Interview.html`.

## Build locally

```sh
npm ci --include=dev
npm run build && npm run standalone
```

Serve `out/` with a static web server. Append `?replay=1` to the URL when testing on localhost. The default localhost mode connects to the Java interview server for editable messages.
