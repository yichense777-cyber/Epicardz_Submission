import "dotenv/config";
import { createServer } from "http";
import net from "net";
import { createApp } from "./app";

// NOTE: this file runs the local dev server standalone. The frontend is a
// separate Vite package (see /frontend) with its own dev server, proxying
// /api requests here in dev (see frontend/vite.config.ts) and calling the
// deployed API Gateway URL in production. This server no longer serves any
// frontend assets itself.
//
// lambda.ts wraps the same createApp() Express app for AWS Lambda via
// serverless-http, so the route logic in app.ts only exists once.

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = createApp();
  const server = createServer(app);
  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
