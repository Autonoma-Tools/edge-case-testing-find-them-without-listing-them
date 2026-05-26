/**
 * Playwright boundary-value test for a numeric quantity input.
 *
 * The field under test is expected to:
 *   - accept the minimum valid value (1)
 *   - accept the maximum valid value (99)
 *   - reject values above the maximum (100) with a visible error
 *   - reject zero with a visible error
 *
 * The assertion goes one step beyond "the input accepts the value".
 * For rejected inputs we also assert that the server endpoint never
 * receives the out-of-range value, by listening for the POST request
 * and failing the test if it fires with a bad payload.
 *
 * Replace BASE_URL and the selectors with your application's values.
 */

import { test, expect, type Request } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const FORM_PATH = "/cart";
const SUBMIT_ENDPOINT = "/api/cart/update";

const QUANTITY_INPUT = '[data-testid="quantity-input"]';
const SUBMIT_BUTTON = '[data-testid="submit-quantity"]';
const ERROR_MESSAGE = '[data-testid="quantity-error"]';
const SUCCESS_MESSAGE = '[data-testid="quantity-success"]';

async function fillAndSubmit(page: import("@playwright/test").Page, value: string) {
    await page.goto(`${BASE_URL}${FORM_PATH}`);
    await page.locator(QUANTITY_INPUT).fill(value);
    await page.locator(SUBMIT_BUTTON).click();
}

function captureUpdateRequests(page: import("@playwright/test").Page): Request[] {
    const captured: Request[] = [];
    page.on("request", (req) => {
        if (req.url().includes(SUBMIT_ENDPOINT) && req.method() === "POST") {
            captured.push(req);
        }
    });
    return captured;
}

test.describe("quantity input boundary values", () => {
    test("accepts the minimum valid value (1)", async ({ page }) => {
        const requests = captureUpdateRequests(page);
        await fillAndSubmit(page, "1");
        await expect(page.locator(SUCCESS_MESSAGE)).toBeVisible();
        await expect(page.locator(ERROR_MESSAGE)).toHaveCount(0);
        expect(requests.length).toBe(1);
    });

    test("accepts the maximum valid value (99)", async ({ page }) => {
        const requests = captureUpdateRequests(page);
        await fillAndSubmit(page, "99");
        await expect(page.locator(SUCCESS_MESSAGE)).toBeVisible();
        await expect(page.locator(ERROR_MESSAGE)).toHaveCount(0);
        expect(requests.length).toBe(1);
    });

    test("rejects max+1 (100) with a visible error and never POSTs the bad value", async ({ page }) => {
        const requests = captureUpdateRequests(page);
        await fillAndSubmit(page, "100");
        await expect(page.locator(ERROR_MESSAGE)).toBeVisible();
        await expect(page.locator(ERROR_MESSAGE)).toContainText(/maximum|too\s*(high|large)|99/i);
        const badPayloads = requests.filter((r) => {
            const body = r.postData() ?? "";
            return body.includes("\"quantity\":100") || body.includes("quantity=100");
        });
        expect(badPayloads.length).toBe(0);
    });

    test("rejects zero with a visible error and never POSTs the bad value", async ({ page }) => {
        const requests = captureUpdateRequests(page);
        await fillAndSubmit(page, "0");
        await expect(page.locator(ERROR_MESSAGE)).toBeVisible();
        await expect(page.locator(ERROR_MESSAGE)).toContainText(/at least|minimum|greater than 0|1/i);
        const badPayloads = requests.filter((r) => {
            const body = r.postData() ?? "";
            return body.includes("\"quantity\":0") || body.includes("quantity=0");
        });
        expect(badPayloads.length).toBe(0);
    });
});
