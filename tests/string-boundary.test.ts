/**
 * Vitest unit tests for string-boundary conditions on a hypothetical
 * user-profile `bio` field handler.
 *
 * Behavior under test:
 *   - empty string input  -> returns empty string (or null), never throws
 *   - whitespace-only     -> trimmed to empty string (or null)
 *   - 10,000-char input   -> truncated to documented MAX_BIO_LENGTH,
 *                            never silently passed through
 *   - valid input         -> returned as-is (trimmed)
 *
 * If your real handler returns `null` instead of `""` for the empty
 * case, set EMPTY_BIO_RETURN below to null and the tests stay green.
 */

import { describe, it, expect } from "vitest";

export const MAX_BIO_LENGTH = 280;
const EMPTY_BIO_RETURN: string | null = "";

export function normalizeBio(input: unknown): string | null {
    if (input === undefined || input === null) {
        return EMPTY_BIO_RETURN;
    }
    if (typeof input !== "string") {
        throw new TypeError(`bio must be a string, got ${typeof input}`);
    }
    const trimmed = input.trim();
    if (trimmed.length === 0) {
        return EMPTY_BIO_RETURN;
    }
    if (trimmed.length > MAX_BIO_LENGTH) {
        return trimmed.slice(0, MAX_BIO_LENGTH);
    }
    return trimmed;
}

describe("normalizeBio - string boundary conditions", () => {
    it("returns the empty-bio sentinel for an empty string (does not throw)", () => {
        expect(() => normalizeBio("")).not.toThrow();
        expect(normalizeBio("")).toBe(EMPTY_BIO_RETURN);
    });

    it("returns the empty-bio sentinel for whitespace-only input (trim behavior)", () => {
        expect(normalizeBio("   ")).toBe(EMPTY_BIO_RETURN);
        expect(normalizeBio("\t\n  \n")).toBe(EMPTY_BIO_RETURN);
    });

    it("truncates a 10,000-character input to MAX_BIO_LENGTH (no silent passthrough)", () => {
        const longInput = "a".repeat(10_000);
        const result = normalizeBio(longInput);
        expect(typeof result).toBe("string");
        expect((result as string).length).toBe(MAX_BIO_LENGTH);
        expect((result as string).length).toBeLessThan(longInput.length);
    });

    it("returns a normal-length bio unchanged (trimmed)", () => {
        expect(normalizeBio("  hello world  ")).toBe("hello world");
    });

    it("handles null and undefined without throwing", () => {
        expect(() => normalizeBio(null)).not.toThrow();
        expect(() => normalizeBio(undefined)).not.toThrow();
        expect(normalizeBio(null)).toBe(EMPTY_BIO_RETURN);
        expect(normalizeBio(undefined)).toBe(EMPTY_BIO_RETURN);
    });
});
