// Turns a failed portal request into a message the user can act on.

export const UNREACHABLE =
  "The service is not reachable right now. Please try again in a moment.";
export const CHECK_FIELDS = "Please check the fields and try again.";
export const WEAK_PASSWORD =
  "Choose a stronger password: avoid repeated characters, sequences and common words.";

const words = (s: string) => s.replaceAll("_", " ");
const REASONS: Record<string, string> = {
  file_already_uploaded: "You already sent this file for this claim. Choose a different photo or document.",
};

/** Message for an HTTP error. `body` is the parsed JSON body, or null when it was not JSON. */
export function apiErrorMessage(status: number, body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return REASONS[detail] ?? words(detail);
  // 5xx, or a response that is not the API's JSON (the proxy could not reach the API).
  if (status >= 500 || body === null) return UNREACHABLE;
  if (status === 413) return "The files are too large: 8 MB per file and 32 MB per submission.";
  if (status === 429) return "Too many attempts. Please wait a moment and try again.";
  if (Array.isArray(detail) && detail.some(d => (d as { type?: string })?.type === "weak_password"))
    return WEAK_PASSWORD;
  return CHECK_FIELDS;
}
