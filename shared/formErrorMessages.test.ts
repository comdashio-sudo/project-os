import { describe, expect, it } from "vitest";
import { FORM_ERROR_MESSAGES } from "./formErrorMessages";
import { projectErrorMessages } from "./projectErrors";

describe("the forms' small copy of the error catalogue", () => {
  it("says every message exactly as the catalogue does", () => {
    for (const [code, message] of Object.entries(FORM_ERROR_MESSAGES)) expect(message, code).toEqual(projectErrorMessages[code as keyof typeof projectErrorMessages]);
  });
});
