/**
 * Vitest two-part locale-coverage test.
 *
 * Part 1 - JSON validity:
 *   Walk every file matching `locales/*.json`, parse it, and fail the
 *   test if any file is not valid JSON. Malformed JSON in a locale
 *   bundle ships as a runtime crash in the browser; catch it in CI.
 *
 * Part 2 - Key coverage:
 *   Treat `locales/en.json` as the canonical key set. For every other
 *   locale file, assert that every key (recursively, dot-paths) that
 *   exists in `en.json` also exists in the other locale. The bug this
 *   catches: a key added to `en.json` but forgotten in `fr.json`
 *   renders the raw key string ("checkout.shipping.estimate") to
 *   French-locale users.
 *
 * The test resolves locale files relative to the project root via a
 * configurable LOCALES_DIR. Default points at `locales/` next to the
 * project root.
 */

import { describe, it, expect, beforeAll } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { globSync } from "glob";

const LOCALES_DIR = process.env.LOCALES_DIR
    ? path.resolve(process.env.LOCALES_DIR)
    : path.resolve(process.cwd(), "locales");

const CANONICAL_LOCALE = "en.json";

interface LocaleFile {
    file: string;
    name: string;
    raw: string;
    parsed: Record<string, unknown> | null;
    parseError: string | null;
}

function loadLocaleFiles(): LocaleFile[] {
    const pattern = path.join(LOCALES_DIR, "*.json").replace(/\\/g, "/");
    const files = globSync(pattern);
    return files.map((file) => {
        const raw = fs.readFileSync(file, "utf8");
        try {
            const parsed = JSON.parse(raw) as Record<string, unknown>;
            return { file, name: path.basename(file), raw, parsed, parseError: null };
        } catch (err) {
            return {
                file,
                name: path.basename(file),
                raw,
                parsed: null,
                parseError: err instanceof Error ? err.message : String(err),
            };
        }
    });
}

function collectKeys(obj: unknown, prefix = "", out: string[] = []): string[] {
    if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
        out.push(prefix);
        return out;
    }
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        const next = prefix ? `${prefix}.${key}` : key;
        collectKeys(value, next, out);
    }
    return out;
}

describe("locale JSON validity", () => {
    let locales: LocaleFile[];

    beforeAll(() => {
        locales = loadLocaleFiles();
    });

    it("finds at least one locale file", () => {
        expect(locales.length, `no locale files found in ${LOCALES_DIR}`).toBeGreaterThan(0);
    });

    it("every locale file is valid JSON", () => {
        const malformed = locales.filter((l) => l.parseError !== null);
        const messages = malformed.map((l) => `${l.name}: ${l.parseError}`);
        expect(malformed, `malformed locale files:\n${messages.join("\n")}`).toHaveLength(0);
    });
});

describe("locale key coverage against canonical en.json", () => {
    let locales: LocaleFile[];
    let canonical: LocaleFile | undefined;
    let canonicalKeys: Set<string>;

    beforeAll(() => {
        locales = loadLocaleFiles();
        canonical = locales.find((l) => l.name === CANONICAL_LOCALE);
        canonicalKeys = canonical?.parsed
            ? new Set(collectKeys(canonical.parsed))
            : new Set();
    });

    it("canonical locale en.json exists and is parseable", () => {
        expect(canonical, `${CANONICAL_LOCALE} not found in ${LOCALES_DIR}`).toBeDefined();
        expect(canonical?.parsed, `${CANONICAL_LOCALE} failed to parse`).not.toBeNull();
    });

    it("every non-canonical locale contains every canonical key", () => {
        const others = locales.filter((l) => l.name !== CANONICAL_LOCALE && l.parsed !== null);
        const missing: { locale: string; keys: string[] }[] = [];

        for (const locale of others) {
            const keys = new Set(collectKeys(locale.parsed!));
            const missingForLocale = [...canonicalKeys].filter((k) => !keys.has(k));
            if (missingForLocale.length > 0) {
                missing.push({ locale: locale.name, keys: missingForLocale });
            }
        }

        const report = missing
            .map((m) => `${m.locale} missing ${m.keys.length} key(s):\n  - ${m.keys.join("\n  - ")}`)
            .join("\n\n");
        expect(missing, `locales with missing keys:\n\n${report}`).toHaveLength(0);
    });
});
