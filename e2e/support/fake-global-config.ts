// A stand-in for the Global Config API, enough for @vercel/global-config to
// read one item: GET /<id>/item/<key> returns the item as JSON. Started by
// playwright.config.ts.
import { createServer } from "node:http";
import { globalConfigPort, weightOverrides } from "./servers.ts";

const items: Record<string, unknown> = { "experiment-weights": weightOverrides };

createServer((request, response) => {
  const match = /^\/ecfg_e2e\/item\/([^/?]+)/.exec(request.url ?? "");
  if (request.url === "/") {
    response.end("ok");
  } else if (match?.[1] && match[1] in items) {
    response.writeHead(200, { "content-type": "application/json", "x-edge-config-digest": "e2e" });
    response.end(JSON.stringify(items[match[1]]));
  } else {
    // A 404 with a digest is how the API says "no such item".
    response.writeHead(404, { "x-edge-config-digest": "e2e" });
    response.end();
  }
}).listen(globalConfigPort, "127.0.0.1");
