import { describe, expect, it } from "vitest";
import { a11ySummaryOf, colorLiterals, contrastProblems, contrastRatio, dimensionLiterals, missingTranslations, overBudget, perfMetricsOf, tokenColors, tokenDimensions, unusedTranslations } from "../../src/core/checks/index.js";

const tokens = {
  color: {
    $type: "color",
    base: { ink: { $value: "#111111" }, paper: { $value: "#FFFFFF" }, mist: { $value: "#DDDDDD" } },
    light: {
      surface: { $value: "{color.base.paper}" },
      "on-surface": { $value: "{color.base.ink}" },
      card: { $value: { colorSpace: "srgb", components: [1, 1, 1] } },
      "on-card": { $value: "{color.base.mist}" },
    },
  },
  spacing: { sm: { $type: "dimension", $value: "8px" }, md: { $type: "dimension", $value: { value: 1, unit: "rem" } } },
  radius: { card: { $type: "dimension", $value: 12 } },
};

describe("deterministic checks", () => {
  it("computes WCAG contrast and flags on-<role> pairs below AA", () => {
    expect(Math.round(contrastRatio([0, 0, 0], [255, 255, 255]))).toBe(21);
    expect(contrastProblems(tokens)).toEqual({ pairs: 2, problems: [{ text: "color.light.on-card", background: "color.light.card", ratio: 1.36 }] });
  });

  it("knows the token colors and finds color literals in code", () => {
    expect([...tokenColors(tokens)].sort()).toEqual(["#111111", "#DDDDDD", "#FFFFFF"]);
    expect(colorLiterals("a { color: #fff; border: #12345678 } Color(0xFF2E7D32)")).toEqual(["#FFFFFF", "#123456", "#2E7D32"]);
  });

  it("lists keys a locale lacks within its group", () => {
    expect(missingTranslations([
      { group: "l10n", locale: "en", file: "l10n/app_en.arb", keys: ["hello", "bye"] },
      { group: "l10n", locale: "vi", file: "l10n/app_vi.arb", keys: ["hello"] },
      { group: "other", locale: "en", file: "x/en.json", keys: ["only"] },
    ])).toEqual([{ file: "l10n/app_vi.arb", locale: "vi", missing: ["bye"] }]);
  });

  it("finds translation keys no code uses, per stack (D-093)", () => {
    const files = [
      { group: "lib/l10n", locale: "en", file: "lib/l10n/app_en.arb", keys: ["hello", "bye"] },
      { group: "lib/l10n", locale: "vi", file: "lib/l10n/app_vi.arb", keys: ["hello", "bye"] },
      { group: "src/locales", locale: "en", file: "src/locales/en.json", keys: ["menu.open", "menu.close"] },
    ];
    const code = [{ file: "lib/home.dart", text: "Text(l10n.hello)" }, { file: "src/app.ts", text: "t('menu.open')" }];
    expect(unusedTranslations(files, code)).toEqual([
      { group: "lib/l10n", files: ["lib/l10n/app_en.arb", "lib/l10n/app_vi.arb"], unused: ["bye"] },
      { group: "src/locales", files: ["src/locales/en.json"], unused: ["menu.close"] },
    ]);
  });

  it("reads the spacing and radius scales and finds such literals in code (D-093)", () => {
    expect(tokenDimensions(tokens)).toEqual({ spacing: new Set([8, 16]), radius: new Set([12]) });
    expect(dimensionLiterals("Padding(padding: EdgeInsets.symmetric(horizontal: 16, vertical: 10)); BorderRadius.circular(9); SizedBox(height: 1)", "a.dart")).toEqual({ spacing: [16, 10], radius: [9] });
    expect(dimensionLiterals("VStack(spacing: 14) { }.padding(.horizontal, 8).cornerRadius(6)", "a.swift")).toEqual({ spacing: [8, 14], radius: [6] });
    expect(dimensionLiterals(".a { padding: 8px 13px; border-radius: 12px; margin: 0 }", "a.css")).toEqual({ spacing: [8, 13], radius: [12] });
    expect(dimensionLiterals("style={{ padding: 20, borderTopLeftRadius: 4 }}", "a.tsx")).toEqual({ spacing: [20], radius: [4] });
  });

  it("reads accessibility and performance reports and checks the budgets (D-095)", () => {
    expect(a11ySummaryOf({ violations: [{ id: "label", impact: "critical", nodes: [1] }, { id: "region", impact: "moderate", nodes: [1, 2] }] })).toEqual({ violations: [{ id: "label", impact: "critical", nodes: 1 }, { id: "region", impact: "moderate", nodes: 2 }], blocking: 1 });
    expect(a11ySummaryOf({ nothing: true })).toBeNull();
    const lighthouse = { audits: { "largest-contentful-paint": { numericValue: 3100 }, "cumulative-layout-shift": { numericValue: 0.02 } }, categories: { performance: { score: 0.83 } } };
    expect(perfMetricsOf(lighthouse)).toEqual({ lcp_ms: 3100, cls: 0.02, performance_score: 83 });
    expect(overBudget({ lcp_ms: 3100, cls: 0.02, performance_score: 83 }, { lcp_ms: 2500, cls: 0.1, performance_score_min: 90, startup_ms: 2000 })).toEqual([
      { metric: "lcp_ms", value: 3100, budget: 2500, kind: "max" },
      { metric: "performance_score", value: 83, budget: 90, kind: "min" },
      { metric: "startup_ms", value: null, budget: 2000, kind: "max" },
    ]);
  });
});
