# Production deployment

CubeTimer-web is a static Vite SPA. In production it is built with a public CubeSync URL baked into the bundle, then served by a Cloudflare Worker without a script (`cubetimer-web`), which is configured in [`wrangler.jsonc`](../wrangler.jsonc). Response headers are in [`public/_headers`](../public/_headers).

## URLs

| Role | URL |
| --- | --- |
| Web app | `https://cubetimer.dev` |
| CubeSync API | `https://api.cubetimer.dev` |

CubeSync must have the web origin as its `CLIENT_URL` and in `ALLOWED_ORIGINS`. It does by default.

To build and deploy from a checkout instead of GitHub Actions:

```bash
VITE_CUBESYNC_URL=https://api.cubetimer.dev npm run build
npx wrangler deploy
```

## Google sign-in

Off in production for now: the deploy workflow doesn't pass the client ID to the build. To turn it back on, add `VITE_GOOGLE_CLIENT_ID: ${{ vars.VITE_GOOGLE_CLIENT_ID }}` to the `env` of its Build step.

1. In Google Cloud Console → APIs & Services → Credentials, create an **OAuth client ID** of type **Web application**.
2. Add `https://cubetimer.dev` (and `http://127.0.0.1:43210` / `http://localhost:43210` for development) under **Authorized JavaScript origins**. No redirect URI is needed — the web app uses the Google Identity Services popup and sends the ID token to CubeSync.
3. Set the client ID as `VITE_GOOGLE_CLIENT_ID` at build time and add the same ID to CubeSync's `GOOGLE_CLIENT_IDS`.

When `VITE_GOOGLE_CLIENT_ID` is unset the Google buttons are hidden.

## GitHub Actions deploy

Workflow: [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) runs when you push a `v*` tag (same pattern as CubeSync).

### Repository variables

| Name | Example |
| --- | --- |
| `VITE_GOOGLE_CLIENT_ID` | `1234-abc.apps.googleusercontent.com` (unused while Google sign-in is off) |

The CubeSync URL is set in the workflow itself.

### Repository secrets

| Name | Purpose |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | The account that has the `cubetimer.dev` zone |
| `CLOUDFLARE_API_TOKEN` | Created from the "Edit Cloudflare Workers" template, restricted to this account and zone |

### Releasing a version

1. Add an entry for the new tag at the top of [`src/features/legal/releaseNotes.ts`](../src/features/legal/releaseNotes.ts). It is shown on the in-app Release notes page (`/release-notes`, linked from the footer), which also marks the version the visitor is running.
2. Merge to `main`, then tag and push: `git tag v0.4.0 && git push origin v0.4.0`.

The build embeds the tag name as the app version. Open clients pick up the new deploy without a hard refresh: the service worker installs and activates it in the background (it also checks hourly and whenever the app returns to the foreground), and the page reloads onto it when that is harmless — within 30 seconds of the app being opened or brought back, on the next page change, or while the tab is hidden, never during a solve. See [`src/app/appUpdate.ts`](../src/app/appUpdate.ts).

### First deploy checklist

1. CubeSync is healthy: `curl -fsS https://api.cubetimer.dev/health/ready`
2. The secrets above are set
3. Create and push a version tag
4. Open `https://cubetimer.dev` and confirm sign-in / sync against the API
5. Delete what belonged to the former server: the secrets `DEPLOY_HOST`, `DEPLOY_USER`, and `DEPLOY_SSH_KEY`, and the variables `DEPLOY_PATH` and `VITE_CUBESYNC_URL`

Authenticated API traffic is not cached by the service worker. See also [CubeSync deployment](https://github.com/Maciek-Hetman/cubesync/blob/main/docs/deployment.md).

## Solves saved at the former address

The app used to run at `https://cubetimer.cc`. Browsers keep saved solves per origin, so `https://cubetimer.dev` cannot show them, and there is no export. Users can only upload them from the old address, which needs this version of the app there:

1. Add `cubetimer.cc` as a zone to the same Cloudflare account, and delete its records for `cubetimer.cc` that point to the former server.
2. Add `{ "pattern": "cubetimer.cc", "custom_domain": true }` to `routes` in `wrangler.jsonc`, and include the new zone in the API token.
3. In CubeSync, set `ALLOWED_ORIGINS` to `https://cubetimer.dev,https://cubetimer.cc` and deploy it.
4. Release this app.
5. For Google sign-in, add `https://cubetimer.cc` to the authorized JavaScript origins if it isn't there.

Users then open the old address, create an account, and find their solves at `https://cubetimer.dev` after signing in there. Never connect `api.cubetimer.cc`: older versions of the apps would hide the solves.
