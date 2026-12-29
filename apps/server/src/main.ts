import { EASYOBS_META } from "@kawsar/shared";
import { createEasyObsServer } from "./app.js";

const port = Number(process.env["EASYOBS_PORT"] ?? EASYOBS_META.defaultPort);
const host = process.env["EASYOBS_HOST"] ?? EASYOBS_META.defaultHost;

async function main(): Promise<void> {
  const ctx = await createEasyObsServer({ port, host });
  await ctx.app.listen({ port, host });

  console.log(`\n=======================================================`);
  console.log(`  ${EASYOBS_META.appName} v${EASYOBS_META.version} (${EASYOBS_META.appId})`);
  console.log(`  Author: ${EASYOBS_META.authorName} | OS: ${process.platform}`);
  console.log(`  Studio UI & Dock : http://127.0.0.1:${port}/`);
  console.log(`  Overlay (16:9)   : http://127.0.0.1:${port}/overlay/?aspect=16x9&mode=live`);
  console.log(`  Overlay (9:16)   : http://127.0.0.1:${port}/overlay/?aspect=9x16&mode=live`);
  console.log(`  Data Directory   : ${ctx.dataDir}`);
  console.log(`=======================================================\n`);

  const shutdown = async () => {
    console.log(`\nShutting down ${EASYOBS_META.appName} safely...`);
    await ctx.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void main().catch((err) => {
  console.error("easyOBS fatal startup error:", err);
  process.exit(1);
});
