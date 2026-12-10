import { describe, expect, it } from "vitest";

import { CHECK_FIELDS, UNREACHABLE, WEAK_PASSWORD, apiErrorMessage } from "./api-errors";

describe("apiErrorMessage", () => {
  it("shows the API's own reason when it gives one", () => {
    expect(apiErrorMessage(409, { detail: "no_outstanding_request" })).toBe("no outstanding request");
    expect(apiErrorMessage(403, { detail: "policy_not_held" })).toBe("policy not held");
  });

  it("says the service is unreachable when the proxy could not reach the API", () => {
    // Next.js answers a failed proxy with a 500 page that is not JSON.
    expect(apiErrorMessage(500, null)).toBe(UNREACHABLE);
    expect(apiErrorMessage(502, {})).toBe(UNREACHABLE);
    expect(apiErrorMessage(503, { detail: [] })).toBe(UNREACHABLE);
    expect(apiErrorMessage(404, null)).toBe(UNREACHABLE);
  });

  it("keeps 'check the fields' for real validation errors only", () => {
    expect(apiErrorMessage(422, { detail: [{ loc: ["body", "files"], type: "missing" }] })).toBe(CHECK_FIELDS);
    expect(apiErrorMessage(422, { detail: [{ type: "weak_password" }] })).toBe(WEAK_PASSWORD);
  });

  it("explains size and rate limits", () => {
    expect(apiErrorMessage(413, {})).toMatch(/8 MB per file/);
    expect(apiErrorMessage(429, {})).toMatch(/wait a moment/);
  });

  it("says when a file was already sent", () => {
    expect(apiErrorMessage(409, { detail: "file_already_uploaded" })).toBe(
      "You already sent this file for this claim. Choose a different photo or document.",
    );
  });
});
