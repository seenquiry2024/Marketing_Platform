# Start Smart

Start Smart uses Next.js, React, TypeScript and Tailwind for its web shell, NestJS for the API, Prisma with MongoDB for storage and JWT cookies for authenticated sessions. The existing 15 screens share their original renderer, CSS and business rules with the offline edition. The sign-in form uses a local shadcn-style button built with Radix and CVA.

## Run on Windows

Install Node.js 24 and double-click **Start-Smart.cmd in the repository root**. On first run it installs dependencies and builds both services. It starts a local MongoDB replica set, the API at 127.0.0.1 port 4189 and the web app at http://127.0.0.1:3000. Allow time for the initial MongoDB binary download. Create the first administrator and use Clients to add sample accounts if desired. Press Ctrl+C to stop. The development database and signing key persist in data/local. Keep this folder private. This loopback setup is for a trusted local machine only.

The old standalone browser workspace remains available at [outputs/Orbit.html](outputs/Orbit.html). Its IndexedDB data stays in the original browser profile. Opening the rebuilt server edition starts a separate workspace. The launcher inside outputs/ runs the older JSON server.

## Build and verify

From the repository root run

    npm ci --include=dev
    npm run build
    node local.cjs

To update the shared screens, edit work/ and run npm ci --prefix work followed by node work/assemble.cjs before rebuilding. The Next build adapter extracts the original UI from outputs/Orbit.html. The new app uses api/workflows.cjs for server rules and outputs/lib/core.cjs for shared actions.

For integration tests stop the local server, set CHROMIUM_PATH to a Chromium executable and run npm test. Tests use an isolated MongoDB replica set and ports 4189 and 4298. They check sign-in, authorization, client conversations, approvals, navigation, session revocation and persistence, plus text, element geometry and screenshot comparisons at two viewport sizes. The visual threshold allows RGB rounding of 3 out of 255 per channel. See .github/workflows/verify.yml for browser installation.

## MongoDB and Render

Use a private MongoDB replica set or Atlas connection string with a database name. Transactions require a replica set. The application creates collections on first write. Accounts, sessions, client records and media are separate. Each client's metadata and messages must fit in one MongoDB document. Uploaded files and PDFs use separate media records or a private S3-compatible bucket. Plan for aggregate payload limits at the hosting provider, especially when returning media. Keep one API instance for in-process collaborative caption editing.

For an existing JSON server, stop it, back up its data directory and set DATABASE_URL for a new empty database. After building, run the following before starting the new API.

    node api/import-workspace.cjs path/to/old/data

The importer reads workspace.json and associated PDFs. It refuses to replace an existing workspace. It does not read browser storage. Test the import with a backup first.

The [Render Blueprint](render.yaml) provisions a **paid** Node web service and a Redis-compatible Render Key Value instance. Set DATABASE_URL, WEB_ORIGIN (exact HTTPS frontend origin) and a strong initial ADMIN_PASSWORD. ADMIN_NAME defaults to Admin. Render generates JWT_SECRET. Remove the bootstrap password from the environment once the administrator exists. Remote first-user registration is disabled. The API listens on PORT and exposes GET /health. JWTs expire after eight hours. Logout and account removal invalidate sessions in MongoDB.

Build the Next frontend from the repository root with API_ORIGIN set to the Render service's HTTPS URL. Run npm run build:web and npm run start:web for a Node host. For Vercel use the Next.js preset with the repository root, npm ci --include=dev, npm run build:web and web/.next as the build output. Requests use same-origin Next rewrites. Rebuild after changing the backend URL. Test uploads against the provider's request size limits before rollout.

## Optional services

- REDIS_URL enables the BullMQ scheduler. A local timer runs when Redis is absent.
- S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and optional S3_ENDPOINT enable private S3 or R2 media storage. Keep access to the original bucket for existing files.
- NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY enable Supabase Realtime refresh signals. No message body is broadcast. The authenticated API remains the only source for chat, with four-second polling as a fallback.
- SENTRY_DSN enables backend error reporting. Configure privacy filters before connecting real workspaces.
- See [the existing workflow guide](outputs/README.md) for OpenAI and the publishing, inbox and notification webhook contracts. An n8n workflow or another authorized connector can implement those contracts. Social accounts still require provider authorization. No provider credentials are bundled.
