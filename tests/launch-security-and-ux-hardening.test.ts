import { describe, it, expect, beforeEach } from "vitest";
import { sanitizeRawSvgMarkupForEmbed } from "../src/math-pdf-core/pdf-layout-engine/svg-raw-markup-sanitizer";
import { sanitizeLegacyHtmlSnapshot } from "../src/core/security/safe-legacy-html-snapshot-sanitizer";
import {
  checkAuthRateLimit,
  clearAuthRateLimitBucketsForTests,
} from "../src/core/auth/simple-auth-rate-limiter";
import { buildIsolatedA4PrintHtml } from "../src/features/pdf-preview-controls/pdf-isolated-print-trigger";
import { DEFAULT_PDF_PRINT_SETTINGS_SSOT } from "../src/math-pdf-core/ssot/pdf-print-settings-ssot";
import { validateStructuredFigureMath } from "../src/math-pdf-core/structured-figures/structured-figure-math-validator";

describe("launch security and UX hardening", () => {
  beforeEach(() => {
    clearAuthRateLimitBucketsForTests();
  });

  it("strips dangerous SVG tags, styles, animations, use, and entity-encoded links", () => {
    const dirty = `<svg viewBox="0 0 100 100"><style>body{display:none}</style><script>alert(1)</script><animate attributeName="href" to="javascript:alert(1)"/><use href="#x"/><a href="&#106;avascript:alert(1)" xlink:href="data:image/svg+xml;base64,AA"><circle cx="10" cy="10" r="5" onload="alert(1)"/></a></svg>`;
    const clean = sanitizeRawSvgMarkupForEmbed(dirty);
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/<style/i);
    expect(clean).not.toMatch(/<animate/i);
    expect(clean).not.toMatch(/<use/i);
    expect(clean).not.toMatch(/onload=/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).not.toMatch(/&#106;/i);
    expect(clean).not.toMatch(/data:image\/svg\+xml/i);
    expect(clean).toContain("<circle");
  });

  it("sanitizes legacy HTML snapshots without removing safe math markup", () => {
    const dirty = `<div class="sheet"><p>س + 5 = 10</p><script>fetch('/api/teacher/annual-student-wipe')</script><img src="x" onerror="alert(1)"><a href="javascript:alert(2)">x</a><iframe src="https://evil.test"></iframe></div>`;
    const clean = sanitizeLegacyHtmlSnapshot(dirty);
    expect(clean).toContain("س + 5 = 10");
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/onerror=/i);
    expect(clean).not.toMatch(/javascript:/i);
    expect(clean).not.toMatch(/<iframe/i);
  });

  it("escapes customDocumentTitle inside isolated print HTML <title>", () => {
    const html = buildIsolatedA4PrintHtml("<p>اختبار</p>", {
      ...DEFAULT_PDF_PRINT_SETTINGS_SSOT,
      customDocumentTitle: `</title><script>alert("xss")</script><title>`,
    });
    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).toContain("&lt;/title&gt;&lt;script&gt;");
  });

  it("rate limits rapid bursts while allowing normal login usage", () => {
    const t0 = 1_700_000_000_000;
    expect(checkAuthRateLimit({ bucketKey: "u:1", maxAttempts: 3, windowMs: 60_000, nowMs: t0 }).allowed).toBe(true);
    expect(checkAuthRateLimit({ bucketKey: "u:1", maxAttempts: 3, windowMs: 60_000, nowMs: t0 + 1000 }).allowed).toBe(true);
    expect(checkAuthRateLimit({ bucketKey: "u:1", maxAttempts: 3, windowMs: 60_000, nowMs: t0 + 2000 }).allowed).toBe(true);
    const blocked = checkAuthRateLimit({ bucketKey: "u:1", maxAttempts: 3, windowMs: 60_000, nowMs: t0 + 3000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(checkAuthRateLimit({ bucketKey: "u:1", maxAttempts: 3, windowMs: 60_000, nowMs: t0 + 61_000 }).allowed).toBe(true);
  });

  it("validates frequency_table structured figure payloads", () => {
    const bad = validateStructuredFigureMath({
      template: "frequency_table",
    } as never);
    expect(bad.isValid).toBe(false);
    expect(bad.errorsAr.length).toBeGreaterThan(0);

    const good = validateStructuredFigureMath({
      template: "frequency_table",
      headers: ["المجموعة", "التكرار"],
      rows: [["10-", "5"]],
    } as never);
    expect(good.isValid).toBe(true);
  });
});
