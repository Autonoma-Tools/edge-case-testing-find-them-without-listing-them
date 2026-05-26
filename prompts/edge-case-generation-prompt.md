# Edge Case Test Generation Prompt

A structured prompt template for Claude Code, Cursor, or any coding
agent that can generate Playwright tests from a feature description
plus a list of production errors. Fill the slots in `[BRACKETS]`
before sending.

## Why this prompt exists

A vanilla prompt like "write a Playwright test for the checkout flow"
produces a happy-path test. This prompt constrains the agent to real
failure modes (your Sentry errors) and to explicit edge-case
categories that vanilla prompts skip. The closing assertion-style
constraint blocks the most common failure mode of AI-generated tests:
assertions that only check status codes and never the response body.

## The template

```
You are generating Playwright tests for the [FEATURE_NAME] feature.

HAPPY PATH (already covered by an existing test, do NOT regenerate):
[HAPPY_PATH_DESCRIPTION]

PRODUCTION ERRORS observed in Sentry over the last 30 days for this
feature. Each line is a real exception users hit. Generate one
Playwright test that reproduces each one:

[SENTRY_ERROR_LIST]
  - Example: "TypeError: Cannot read properties of undefined (reading 'id') at /checkout/confirm"
  - Example: "ValidationError: quantity must be <= 99 at /api/cart/update"
  - Example: "URIError: URI malformed at /api/uploads/download"

ADDITIONAL EDGE-CASE CATEGORIES to cover beyond the Sentry list. For
each category, generate at least one Playwright test:

  1. Empty input. Test every required text field with an empty
     string. Assert a visible error message AND assert the form
     submit endpoint is never POSTed.

  2. Maximum-length input. For every text field with a documented
     max length N, test exactly N characters (must pass) and N+1
     characters (must fail with a visible error).

  3. Boundary value. For every numeric field with a valid range
     [min, max], test min, max, min-1, and max+1. min and max must
     pass; min-1 and max+1 must fail with a visible error.

  4. Special characters in filenames and text. Test inputs
     containing parentheses, spaces, accented characters, and
     trailing whitespace. Assert the value round-trips correctly
     through any persistence and display layer.

  5. Malformed input. Test inputs that look valid but break parsers:
     a quantity of "1e5", a date of "2024-13-45", a JSON payload
     with a trailing comma. Assert the server returns a 4xx with a
     useful error message, NOT a 5xx.

  6. Expired session. Test the flow with a session token that has
     been expired server-side. Assert the user is redirected to
     login and the in-flight action is NOT silently dropped.

ASSERTION-STYLE REQUIREMENT (this is non-negotiable):

  Every assertion must check the CONTENT of the response, not just
  the status code. A test that asserts `response.status() === 200`
  is not an edge case test; it is a smoke test. For each test you
  generate:

    - If the test expects success, assert the response body, the
      rendered DOM, or the database/state side-effect contains the
      specific value you expect.
    - If the test expects failure, assert the visible error message
      text and assert that the side-effect (e.g. database write,
      outbound API call) did NOT occur.
    - For asynchronous bugs (race conditions, eventual consistency),
      use Playwright's auto-retrying assertions (`expect(...).toHaveText`)
      or `waitForResponse`. Never use a fixed `setTimeout`.

OUTPUT FORMAT:
  - One `test.describe` block per category.
  - One `test(...)` per case.
  - All tests in TypeScript using `@playwright/test`.
  - File header comment listing which Sentry error or category each
    test addresses, so the reviewer can audit coverage.
```

## How to use it

1. Run the [Sentry issue-grouping SQL](../queries/sentry-issue-grouping.sql)
   against your events warehouse. Paste the top 10 rows into
   `[SENTRY_ERROR_LIST]`.
2. Fill `[FEATURE_NAME]` and `[HAPPY_PATH_DESCRIPTION]` with the
   feature you want covered.
3. Hand the resulting prompt to your coding agent.
4. Review the generated tests against the three known gaps:
   - Boundary tests whose assertion is just "value accepted".
   - Assertions that never fail (often on async or race code paths).
   - Cases the agent skipped because they require out-of-band setup
     (DB seed, mocked third-party, feature flag). Add those by hand.
