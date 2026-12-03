// Q-81 (4): the types of a custom column and how a value is checked — one rule for the server (import) and the screen.
export const CUSTOM_FIELD_TYPES = ["text", "number", "date"] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

/** Why a value does not fit its column's type (an import error code), or null. An empty value always fits: the column is optional. */
export function customValueProblem(type: CustomFieldType, value: string): "IMPORT_INVALID_NUMBER" | "IMPORT_INVALID_DATE" | "IMPORT_VALUE_TOO_LONG" | null {
  const text = value.trim();
  if (!text) return null;
  if (text.length > 2000) return "IMPORT_VALUE_TOO_LONG";
  if (type === "number") return /^-?\d+(\.\d+)?$/.test(text.replace(/,/g, "")) ? null : "IMPORT_INVALID_NUMBER";
  if (type === "date") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    if (!match) return "IMPORT_INVALID_DATE";
    const date = new Date(`${text}T00:00:00Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text ? "IMPORT_INVALID_DATE" : null;
  }
  return null;
}
