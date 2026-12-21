# Third-party software

Direct runtime dependencies:

| Package | Version | License |
| --- | --- | --- |
| preact | 10.29.8 | MIT |
| pdf-lib | 1.17.1 | MIT |
| @fontsource-variable/inter | 5.2.8 | OFL-1.1 |

Transitive runtime dependencies pulled in by those packages:

| Package | Version | License |
| --- | --- | --- |
| @pdf-lib/standard-fonts | 1.0.0 | MIT |
| @pdf-lib/upng | 1.0.1 | MIT |
| pako | 1.0.11 | MIT AND Zlib |
| tslib | 1.14.1 | 0BSD |

`pako` is the compression library required by `pdf-lib`. Its SPDX expression is MIT AND Zlib. Both are permissive. Zlib is the same family of license as the zlib library and is not a copyleft license.

Build and test tools (TypeScript, Vite, Vitest, vite-node, Playwright, axe) are devDependencies and are not shipped to visitors. The Inter font files are self-hosted from the OFL package. No other font or style host is used.

`npm audit --omit=dev` reported 0 vulnerabilities at the time of this build.
