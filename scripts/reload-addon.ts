import * as net from "node:net";
import * as fs from "node:fs";
import * as path from "node:path";

const SOCKET_PATH = "\u0000127.0.0.1:6000";
const ADDON_DIR = path.resolve(process.cwd(), "dist");
const DEBOUNCE_MS = 350;

interface RdpMessage {
  from?: string;
  to?: string;
  type?: string;
  addonsActor?: string;
  addon?: { id: string; actor?: string };
  addons?: Array<{ id: string; actor: string; temporarilyInstalled?: boolean }>;
  error?: string;
  message?: string;
  [key: string]: unknown;
}

class FirefoxRdpClient {
  private socketPath: string;
  private socket: net.Socket;
  private buffer = Buffer.alloc(0);
  private pendingRequests = new Map<string, (res: RdpMessage) => void>();
  private addonsActor: string | null = null;
  private currentAddonId: string | null = null;

  constructor(socketPath: string) {
    this.socketPath = socketPath;
    this.socket = new net.Socket();
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.once("error", reject);
      this.socket.connect(this.socketPath, () => {
        this.socket.off("error", reject);
        this.setupParser();
        resolve();
      });
    });
  }

  private setupParser(): void {
    this.socket.on("data", (chunk: Buffer) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);

      while (true) {
        const colonIdx = this.buffer.indexOf(":");
        if (colonIdx === -1) break;

        const length = parseInt(
          this.buffer.subarray(0, colonIdx).toString("utf8"),
          10,
        );
        if (Number.isNaN(length)) {
          this.buffer = Buffer.alloc(0);
          break;
        }

        const packetStart = colonIdx + 1;
        const packetEnd = packetStart + length;
        if (this.buffer.length < packetEnd) break;

        const rawJson = this.buffer
          .subarray(packetStart, packetEnd)
          .toString("utf8");
        this.buffer = this.buffer.subarray(packetEnd);

        const msg: RdpMessage = JSON.parse(rawJson);

        // NOTE: ignore greeting packet
        if (msg.from === "root" && "applicationType" in msg) {
          continue;
        }

        if (msg.from && this.pendingRequests.has(msg.from)) {
          const resolve = this.pendingRequests.get(msg.from)!;
          this.pendingRequests.delete(msg.from);
          resolve(msg);
        }
      }
    });
  }

  private sendRequest(
    to: string,
    type: string,
    payload: Record<string, unknown> = {},
  ): Promise<RdpMessage> {
    return new Promise((resolve, reject) => {
      this.pendingRequests.set(to, (response) => {
        if (response.error) {
          reject(new Error(`${response.error}: ${response.message ?? ""}`));
        } else {
          resolve(response);
        }
      });

      const body = JSON.stringify({ to, type, ...payload });
      const packet = `${Buffer.byteLength(body, "utf8")}:${body}`;
      this.socket.write(packet);
    });
  }

  async init(): Promise<void> {
    await this.connect();
    const rootRes = await this.sendRequest("root", "getRoot");
    if (!rootRes.addonsActor) {
      throw new Error("Could not retrieve addonsActor от Firefox");
    }
    this.addonsActor = rootRes.addonsActor;
  }

  async reloadTemporaryAddon(addonPath: string): Promise<void> {
    if (!this.addonsActor) throw new Error("RDP client is not initialized");
    if (!fs.existsSync(path.join(addonPath, "manifest.json"))) return;

    if (this.currentAddonId) {
      const listRes = await this.sendRequest("root", "listAddons");
      const existing = listRes.addons?.find(
        (a) => a.id === this.currentAddonId && a.temporarilyInstalled,
      );

      if (existing?.actor) {
        await this.sendRequest(existing.actor, "reload");
        console.log(`[Firefox] reloaded add-on: ${this.currentAddonId}`);
      }
    }

    const installRes = await this.sendRequest(
      this.addonsActor,
      "installTemporaryAddon",
      {
        addonPath,
      },
    );

    if (installRes.addon?.id) {
      this.currentAddonId = installRes.addon.id;
      console.log(
        `[Firefox] Installed temporary add-on: ${this.currentAddonId}`,
      );
    }
  }
}

async function waitForDist(dir: string): Promise<void> {
  while (!fs.existsSync(path.join(dir, "manifest.json"))) {
    await new Promise((r) => setTimeout(r, 250));
  }
}

async function main() {
  console.log("[Watch] Awaiting build dist/manifest.json...");
  await waitForDist(ADDON_DIR);

  const client = new FirefoxRdpClient(SOCKET_PATH);

  try {
    await client.init();
    console.log(`[RDP] Connected to Firefox (${SOCKET_PATH})`);
    await client.reloadTemporaryAddon(ADDON_DIR);
  } catch (err) {
    console.error("[Ошибка RDP]", err);
    process.exit(1);
  }

  let timer: NodeJS.Timeout | null = null;
  let isReloading = false;

  fs.watch(ADDON_DIR, { recursive: true }, (_eventType, filename) => {
    if (!filename) return;

    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      if (isReloading) return;
      isReloading = true;
      console.log(
        `\n[Watch] Detected changes in dist/ (${filename}), reinstalling...`,
      );
      try {
        await client.reloadTemporaryAddon(ADDON_DIR);
      } catch (err) {
        console.error("[Error while reinstalling]", err);
      } finally {
        isReloading = false;
      }
    }, DEBOUNCE_MS);
  });
}

main();
