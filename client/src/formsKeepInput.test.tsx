import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Owner's order 04-12: a form must never lose what the person typed when a save fails (slow network, 500, expired session). The rule that makes it true: the fields are
// cleared where the save SUCCEEDS (onSuccess, or after `await ….mutateAsync(…)`), never right after `.mutate(…)` starts it, because mutate returns at once and the answer
// comes later. This scan fails when a handler starts a save and clears or resets state in the very same statement run.
const root = join(__dirname);
const files: string[] = [];
const walk = (dir: string) => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path); } };
walk(root);

// `x.mutate(args);` or `void x.mutateAsync(args);` followed (same line or next statement) by a state clear: setX(""), setX([]), setX(null), setX(undefined), reset()
const startsSaveThenClears = /(?:^|[\s;{(])(?<!await\s)(?:void\s+)?[\w.]+\.(?:mutate|mutateAsync)\((?:[^;{}]|\{[^{}]*\})*\)\s*;\s*(?:set[A-Z]\w*\((?:""|\[\]|null|undefined|\{\})\)|[\w.]*reset\(\))/;

describe("forms keep what was typed when a save fails", () => {
  it("scans the client and finds no save started and cleared in the same breath", () => {
    expect(files.length).toBeGreaterThan(300); // the scan is not vacuous
    const offenders = files.filter(file => startsSaveThenClears.test(readFileSync(file, "utf8"))).map(file => file.replace(root + "/", ""));
    expect(offenders).toEqual([]);
  });

  it("the scan itself catches the bad shape and lets the good one through", () => {
    expect(startsSaveThenClears.test('onClick={() => { save.mutate({ a: 1 }); setText(""); }}')).toBe(true);
    expect(startsSaveThenClears.test("void save.mutateAsync({ a: 1 }); reset();")).toBe(true);
    expect(startsSaveThenClears.test('const save = trpc.x.useMutation({ onSuccess: () => { setText(""); } });')).toBe(false);
    expect(startsSaveThenClears.test('await save.mutateAsync({ a: 1 }); setText("");')).toBe(false);
  });
});
