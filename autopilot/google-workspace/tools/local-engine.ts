// A local copy of DASHIO's document engine for the Autopilot checks: the same handler production serves (server/documentEngine.ts),
// on 127.0.0.1 only, with a secret from the environment. Run: ENGINE_SECRET=… PORT=4791 npx tsx autopilot/google-workspace/tools/local-engine.ts
import express from "express";
import { createDocumentEngineHandler } from "../../../server/documentEngine";

const secret = process.env.ENGINE_SECRET ?? "", port = Number(process.env.PORT ?? 4791);
if (secret.length < 16) { console.error("ENGINE_SECRET is missing or shorter than 16 characters"); process.exit(2); }
const app = express();
app.use(express.json({ limit: "20mb" }));
app.post("/api/engine/documents/read", createDocumentEngineHandler(() => secret));
app.listen(port, "127.0.0.1", () => console.log(`local engine on http://127.0.0.1:${port}/api/engine/documents/read`));
