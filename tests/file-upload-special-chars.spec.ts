/**
 * Playwright file-upload round-trip test.
 *
 * Reproduces the bug where a filename containing parentheses and a
 * space is URL-encoded at upload time but the download endpoint
 * returns the percent-encoded form in Content-Disposition, so the
 * filename the user sees on download does not match the filename
 * they uploaded.
 *
 * The test:
 *   1. Creates a temp file named "report (2024) final.pdf".
 *   2. Uploads it via the file input.
 *   3. Reads the download endpoint's Content-Disposition header.
 *   4. Asserts the filename in the header equals the original,
 *      with NO percent-encoding (no "%20", no "%28", no "%29").
 *
 * Replace BASE_URL and selectors with your application's values.
 */

import { test, expect } from "@playwright/test";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const UPLOAD_PATH = "/uploads/new";
const FILE_INPUT = 'input[type="file"]';
const SUBMIT_BUTTON = '[data-testid="upload-submit"]';
const UPLOADED_LINK = '[data-testid="last-upload-link"]';

const TRICKY_FILENAME = "report (2024) final.pdf";

test("uploaded filename round-trips through download without percent-encoding", async ({ page, request }) => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "edge-case-upload-"));
    const filePath = path.join(tmpDir, TRICKY_FILENAME);
    fs.writeFileSync(filePath, "%PDF-1.4\nplaceholder body\n");

    try {
        await page.goto(`${BASE_URL}${UPLOAD_PATH}`);
        await page.locator(FILE_INPUT).setInputFiles(filePath);
        await page.locator(SUBMIT_BUTTON).click();

        const link = page.locator(UPLOADED_LINK);
        await expect(link).toBeVisible();
        const downloadUrl = await link.getAttribute("href");
        expect(downloadUrl, "download link must exist").toBeTruthy();

        const absoluteUrl = downloadUrl!.startsWith("http")
            ? downloadUrl!
            : `${BASE_URL}${downloadUrl!}`;
        const response = await request.get(absoluteUrl);
        expect(response.status(), "download endpoint should return 200").toBe(200);

        const disposition = response.headers()["content-disposition"];
        expect(disposition, "Content-Disposition header must be present").toBeTruthy();

        expect(disposition).not.toMatch(/%20/);
        expect(disposition).not.toMatch(/%28/);
        expect(disposition).not.toMatch(/%29/);

        const filenameMatch = disposition!.match(/filename\*?=(?:UTF-8'')?["]?([^";]+)["]?/i);
        expect(filenameMatch, `could not parse filename from: ${disposition}`).toBeTruthy();
        const returnedFilename = decodeURIComponent(filenameMatch![1]);
        expect(returnedFilename).toBe(TRICKY_FILENAME);
    } finally {
        try {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        } catch {
            // best-effort cleanup
        }
    }
});
