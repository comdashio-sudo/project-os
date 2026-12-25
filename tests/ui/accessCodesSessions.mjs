import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { sdk } from "../../server/_core/sdk.ts";
const dir = process.argv[2]; mkdirSync(dir, { recursive: true });
for (const name of ["admin", "one", "two"]) writeFileSync(path.join(dir, name), await sdk.issueSession(name === "admin" ? process.env.OWNER_OPEN_ID : `qa-code-${name}`, { name }), { mode: 0o600 });
process.exit(0);
