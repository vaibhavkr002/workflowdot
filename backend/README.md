# PREPFLOW. Social Resolver Backend

Lightweight Node.js + Express backend for `social-downloader.html`, serving:
- `GET /health`
- `POST /api/social/video-fetch`
- `POST /api/social/video-download`

## Quick Start (Local)

```bash
cd backend
cp .env.example .env
npm install
npm start
```

For auto-reload during development (`node --watch`):

```bash
npm run dev
```

The server starts on **`http://localhost:4000`** by default.

## Connecting to `social-downloader.html`

1. Open `social-downloader.html` in your browser.
2. Paste `http://localhost:4000` into the **Resolver API URL** input.
3. Verify `GET http://localhost:4000/health` returns:
   ```json
   { "status": "ok", "service": "prepflow-social-resolver" }
   ```
4. Plug your preferred media extractor (`yt-dlp`, Cobalt, or a licensed media API) into `resolveThirdPartyStream()` at `// [RESOLVER_HOOK: plug in yt-dlp / stream resolver / API provider here]` inside `server.js`.
