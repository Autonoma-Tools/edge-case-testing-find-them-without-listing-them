# edge-case-testing-find-them-without-listing-them

Companion code for the Autonoma blog post **[Edge Case Testing. Find Them Without Listing Them](https://getautonoma.com/blog/edge-case-testing-find-them-without-listing-them)**.

This repo collects the runnable examples referenced inline in the article:
SQL for mining Sentry into a test backlog, Playwright boundary and
special-character file-upload tests, Vitest string-boundary and i18n
JSON-key validators, and the coding-agent prompt template for edge-case
generation.

## What is in here

```
.
├── queries/
│   └── sentry-issue-grouping.sql         # Group production errors into a ranked edge-case backlog
├── tests/
│   ├── boundary-numeric.spec.ts          # Playwright: min, max, max+1, zero on a quantity field
│   ├── string-boundary.test.ts           # Vitest: empty, whitespace-only, 10,000-char inputs
│   ├── file-upload-special-chars.spec.ts # Playwright: filename round-trip with parens + space
│   └── i18n-key-coverage.test.ts         # Vitest: JSON validity + canonical-key coverage
├── locales/
│   ├── en.json                           # Canonical locale used by the i18n test
│   └── fr.json                           # Fixture locale to validate coverage against
├── prompts/
│   └── edge-case-generation-prompt.md    # Coding-agent prompt template for edge cases
├── package.json
├── playwright.config.ts
├── vitest.config.ts
├── tsconfig.json
├── LICENSE                               # MIT
└── README.md
```

## Requirements

- Node 20 or newer
- npm 10 or newer

## Quickstart

```bash
npm install

# Unit tests (Vitest): string-boundary + i18n key coverage
npm run test:unit

# E2E tests (Playwright): boundary numeric + file upload
npm run test:e2e:install   # first run only, downloads browsers
npm run test:e2e
```

The Playwright tests assume an application is running at
`http://localhost:3000` with the routes and selectors named in each
spec file. Either point them at your own running app via the
`BASE_URL` environment variable, or read the specs as reference and
copy the assertion patterns into your own test suite.

```bash
BASE_URL=https://staging.example.com npm run test:e2e
```

## What each example demonstrates

- **`queries/sentry-issue-grouping.sql`** — turns your error log into a
  ranked edge-case backlog. The header comment maps PostHog column
  names onto Sentry export column names so you can run the same shape
  of query against either warehouse.
- **`tests/boundary-numeric.spec.ts`** — the canonical
  min/max/max+1/zero pattern, plus an assertion that the form's
  submit endpoint is never POSTed with the out-of-range value.
- **`tests/string-boundary.test.ts`** — empty, whitespace-only, and
  10,000-char inputs against a `normalizeBio` handler. Catches the
  three most common string-boundary bugs in one file.
- **`tests/file-upload-special-chars.spec.ts`** — reproduces the
  filename round-trip bug from the article. Asserts no percent-encoded
  octets in the download endpoint's `Content-Disposition` header.
- **`tests/i18n-key-coverage.test.ts`** — walks `locales/*.json`,
  validates each file is parseable, then asserts every key in
  `en.json` exists in every other locale. Use this as a CI gate to
  block raw translation keys from rendering in production.
- **`prompts/edge-case-generation-prompt.md`** — the structured
  prompt template that turns a coding agent from "happy-path test
  generator" into "edge-case test generator". Built to be filled with
  the top rows from the SQL query above.

## License

MIT. See [LICENSE](./LICENSE).
