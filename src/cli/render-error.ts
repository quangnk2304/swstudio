import type { StudioError } from "../application/index.js";

export function renderError(error: StudioError): string {
  return `Error [${error.code}]: ${error.what}\n  Why:  ${error.why}\n  Next: ${error.next}\n`;
}
