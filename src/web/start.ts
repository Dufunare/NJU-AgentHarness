import { existsSync } from "node:fs";
import path from "node:path";

import { createServer } from "./server.js";

const staticRoot = path.resolve(process.cwd(), "dist/web");
const server = createServer({ ...(existsSync(staticRoot) ? { staticRoot } : {}) });
const port = Number(process.env.PORT ?? 3000);

server.listen({ host: "0.0.0.0", port }).catch((error) => {
  server.log.error(error);
  process.exitCode = 1;
});
