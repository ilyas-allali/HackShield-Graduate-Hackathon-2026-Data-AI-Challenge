import { describe, expect, it } from "vitest";
import french from "./fr.json";
import { parseLocale, translator } from "./messages";

describe("interface language", () => {
  it("defaults new and unsupported preferences to French", () => {
    expect([undefined, "de", "fr", "en"].map(parseLocale)).toEqual(["fr", "fr", "fr", "en"]);
  });
  it("renders labels and dynamic values in both languages", () => {
    expect(translator("fr").t("Sign in")).toBe("Se connecter");
    expect(translator("en").t("Sign in")).toBe("Sign in");
    expect(translator("fr").t("Claim {0}", "CLM-001")).toBe("Sinistre CLM-001");
  });
  it("preserves unknown text, whitespace and non-string values", () => {
    const { t } = translator("fr");
    expect(t("  POL-SYN-AUTO-001 ")).toBe("  POL-SYN-AUTO-001 ");
    expect(t(" ")).toBe(" ");
    expect(t(0)).toBe(0);
  });
  it("retains each interpolation slot in every translation", () => {
    const slots = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort();
    for (const [key, translation] of Object.entries(french)) {
      expect(slots(translation), key).toEqual(slots(key));
    }
  });
});
