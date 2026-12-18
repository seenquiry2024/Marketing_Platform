# Start Smart

Agency marketing workspace with client conversations, content planning, approvals and reporting.

- Download the repository and open [outputs/Orbit.html](outputs/Orbit.html) locally for the single-user edition.
- For shared accounts, install Node.js 24 and run [outputs/Start-Smart.cmd](outputs/Start-Smart.cmd) on Windows or run `node outputs/server.cjs` from the project root. Open http://127.0.0.1:4189 to set up the administrator.
- See the [workspace guide](outputs/README.md) for storage, permissions, optional connectors and limitations.

## Development

The editable sources and build script are in work/. From the repository root, run

    npm ci --prefix work
    node work/assemble.cjs

This rebuilds the standalone HTML and server files in outputs/. Commit the generated files alongside source changes. Keep live workspace data and credentials outside version control.

## Browser checks

The Windows test scripts use Playwright Chromium headless shell build 1234. After installing dependencies and that browser, run from the project root

    node work/history-test.cjs
    node work/clients-test.cjs
    node work/picker-test.cjs
    node work/portal-test.cjs

The portal test uses a separate temporary workspace on loopback port 4298.
