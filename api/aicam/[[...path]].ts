/**
 * Serverless mount of the independent AI Camera Monitoring API on the existing
 * Universal Vercel project (no new Vercel app). Data is ephemeral on serverless.
 */
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

type Role = "owner" | "admin" | "operator" | "viewer";
type User = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  branchScope: string;
  active: boolean;
  createdAt: string;
};

type Store = {
  organizations: Array<{ id: string; name: string; countryCode: string; createdAt: string }>;
  branches: Array<{ id: string; organizationId: string; code: string; name: string; createdAt: string }>;
  users: User[];
  cameras: any[];
  devices: any[];
  integrations: any[];
  events: any[];
};

const g = globalThis as typeof globalThis & { __aicamStore?: Store };
function store(): Store {
  if (!g.__aicamStore) {
    g.__aicamStore = {
      organizations: [],
      branches: [],
      users: [],
      cameras: [],
      devices: [],
      integrations: [],
      events: [],
    };
  }
  return g.__aicamStore;
}

const SECRET = process.env.AICAM_JWT_SECRET || process.env.JWT_ACCESS_SECRET || "aicam-vercel-secret";

function b64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function sign(user: User): string {
  const payload = {
    sub: user.id,
    organizationId: user.organizationId,
    email: user.email,
    role: user.role,
    name: user.name,
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(createHmac("sha256", SECRET).update(body).digest());
  return `${body}.${sig}`;
}

function verify(token: string) {
  const [body, sig] = token.split(".");
  if (!body || !sig) throw new Error("bad token");
  const expect = b64url(createHmac("sha256", SECRET).update(body).digest());
  if (expect !== sig) throw new Error("bad signature");
  const padded = body.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const json = JSON.parse(Buffer.from(padded + pad, "base64").toString("utf8"));
  if (json.exp < Date.now()) throw new Error("expired");
  return json as {
    sub: string;
    organizationId: string;
    email: string;
    role: Role;
    name: string;
  };
}

function pathOf(req: VercelRequest): string {
  const raw = (req.url || "").split("?")[0] || "";
  // /api/aicam/... → /...
  const stripped = raw.replace(/^\/api\/aicam/, "") || "/";
  return stripped.startsWith("/") ? stripped : `/${stripped}`;
}

function publicUser(u: User) {
  return {
    id: u.id,
    organizationId: u.organizationId,
    name: u.name,
    email: u.email,
    role: u.role,
    branchScope: u.branchScope,
    active: u.active,
    createdAt: u.createdAt,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();

  const path = pathOf(req);
  const method = (req.method || "GET").toUpperCase();
  const db = store();
  const now = () => new Date().toISOString();

  try {
    if (path === "/health" || path === "/") {
      return res.status(200).json({ ok: true, service: "ai-camera-monitoring-api", mount: "/api/aicam", time: now() });
    }

    if (path === "/v1/meta/brands" && method === "GET") {
      return res.status(200).json({
        brands: [
          { id: "generic", label: "Generic IP Camera", description: "Manual RTSP", protocols: ["rtsp"] },
          { id: "onvif", label: "ONVIF", description: "Standards-based", protocols: ["onvif", "rtsp"] },
          { id: "rtsp", label: "RTSP Stream", description: "Direct RTSP", protocols: ["rtsp"] },
          { id: "hikvision", label: "Hikvision", description: "Vendor API", protocols: ["vendor_api", "rtsp"] },
          { id: "dahua", label: "Dahua", description: "Vendor API", protocols: ["vendor_api", "rtsp"] },
          { id: "axis", label: "Axis", description: "VAPIX / ONVIF", protocols: ["vendor_api", "onvif"] },
        ],
      });
    }

    if (path === "/v1/auth/register" && method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const email = String(body.adminEmail || "").trim().toLowerCase();
      if (!email || !body.adminPassword || !body.organizationName) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      if (db.users.some((u) => u.email === email)) {
        return res.status(409).json({ message: "Email already registered" });
      }
      const orgId = randomUUID();
      const branchId = randomUUID();
      const userId = randomUUID();
      const createdAt = now();
      const passwordHash = await bcrypt.hash(String(body.adminPassword), 10);
      db.organizations.push({
        id: orgId,
        name: String(body.organizationName).trim(),
        countryCode: String(body.countryCode || "PK").toUpperCase(),
        createdAt,
      });
      db.branches.push({
        id: branchId,
        organizationId: orgId,
        code: "MAIN",
        name: String(body.branchName || "Main").trim(),
        createdAt,
      });
      const user: User = {
        id: userId,
        organizationId: orgId,
        name: String(body.adminName || "Admin").trim(),
        email,
        passwordHash,
        role: "owner",
        branchScope: "all",
        active: true,
        createdAt,
      };
      db.users.push(user);
      return res.status(201).json({
        accessToken: sign(user),
        user: publicUser(user),
        organization: db.organizations.find((o) => o.id === orgId),
        branches: db.branches.filter((b) => b.organizationId === orgId),
      });
    }

    if (path === "/v1/auth/login" && method === "POST") {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const email = String(body.email || "").trim().toLowerCase();
      const user = db.users.find((u) => u.email === email && u.active);
      if (!user || !(await bcrypt.compare(String(body.password || ""), user.passwordHash))) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      return res.status(200).json({
        accessToken: sign(user),
        user: publicUser(user),
        organization: db.organizations.find((o) => o.id === user.organizationId),
        branches: db.branches.filter((b) => b.organizationId === user.organizationId),
      });
    }

    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    let userJwt: ReturnType<typeof verify> | null = null;
    if (token && !token.startsWith("aicam_")) {
      try {
        userJwt = verify(token);
      } catch {
        return res.status(401).json({ message: "Invalid or expired token" });
      }
    }

    if (path === "/v1/auth/me" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const user = db.users.find((u) => u.id === userJwt!.sub);
      if (!user) return res.status(401).json({ message: "User not found" });
      return res.status(200).json({
        user: publicUser(user),
        organization: db.organizations.find((o) => o.id === user.organizationId),
        branches: db.branches.filter((b) => b.organizationId === user.organizationId),
      });
    }

    if (path === "/v1/dashboard" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const orgId = userJwt.organizationId;
      const cameras = db.cameras.filter((c) => c.organizationId === orgId);
      const devices = db.devices.filter((d) => d.organizationId === orgId);
      return res.status(200).json({
        stats: {
          cameras: cameras.length,
          camerasOnline: cameras.filter((c) => c.status === "online").length,
          devices: devices.length,
          devicesOnline: devices.filter((d) => d.status === "online").length,
          integrations: db.integrations.filter((i) => i.organizationId === orgId && i.enabled).length,
          events24h: db.events.filter((e) => e.organizationId === orgId).length,
        },
        recentEvents: db.events.filter((e) => e.organizationId === orgId).slice(-20).reverse(),
        brands: [
          { id: "onvif", label: "ONVIF", description: "Standards-based" },
          { id: "rtsp", label: "RTSP", description: "Direct stream" },
          { id: "hikvision", label: "Hikvision", description: "Vendor" },
          { id: "dahua", label: "Dahua", description: "Vendor" },
        ],
      });
    }

    if (path === "/v1/branches" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      return res.status(200).json({
        branches: db.branches.filter((b) => b.organizationId === userJwt!.organizationId),
      });
    }

    if (path === "/v1/cameras" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      return res.status(200).json({
        cameras: db.cameras.filter((c) => c.organizationId === userJwt!.organizationId),
      });
    }

    if (path === "/v1/cameras" && method === "POST") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const camera = {
        id: randomUUID(),
        organizationId: userJwt.organizationId,
        branchId: body.branchId,
        name: body.name || "Camera",
        brand: body.brand || "generic",
        protocol: body.protocol || "rtsp",
        streamUrl: body.streamUrl || null,
        host: body.host || null,
        port: body.port || null,
        enabled: body.enabled !== false,
        status: "online",
        tags: body.tags || [],
        metadata: body.metadata || {},
        lastSeenAt: now(),
        createdAt: now(),
        updatedAt: now(),
        hasPassword: Boolean(body.password),
      };
      db.cameras.push(camera);
      return res.status(201).json({ camera, probe: { ok: true, detail: "accepted" } });
    }

    if (path.startsWith("/v1/cameras/") && method === "PATCH") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const id = path.split("/").pop()!;
      const cam = db.cameras.find((c) => c.id === id && c.organizationId === userJwt!.organizationId);
      if (!cam) return res.status(404).json({ message: "Camera not found" });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      if (typeof body.enabled === "boolean") cam.enabled = body.enabled;
      if (typeof body.name === "string") cam.name = body.name;
      cam.updatedAt = now();
      return res.status(200).json({ camera: cam });
    }

    if (path.startsWith("/v1/cameras/") && method === "DELETE") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const id = path.split("/").pop()!;
      db.cameras = db.cameras.filter(
        (c) => !(c.id === id && c.organizationId === userJwt!.organizationId),
      );
      return res.status(204).end();
    }

    if (path === "/v1/devices" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      return res.status(200).json({
        devices: db.devices.filter((d) => d.organizationId === userJwt!.organizationId),
      });
    }

    if (path === "/v1/devices" && method === "POST") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const device = {
        id: randomUUID(),
        organizationId: userJwt.organizationId,
        branchId: body.branchId,
        deviceKey: `edge_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
        name: body.name || "Edge",
        hostname: body.hostname || null,
        localIp: body.localIp || null,
        version: body.version || null,
        status: "pairing",
        capabilities: body.capabilities || ["inference", "rtsp"],
        lastHeartbeatAt: null,
        createdAt: now(),
        updatedAt: now(),
      };
      db.devices.push(device);
      return res.status(201).json({ device });
    }

    if (path.startsWith("/v1/devices/") && path.endsWith("/heartbeat") && method === "POST") {
      const deviceKey = path.split("/")[3];
      const device = db.devices.find((d) => d.deviceKey === deviceKey);
      if (!device) return res.status(404).json({ message: "Unknown device" });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      device.status = body.status === "offline" || body.status === "degraded" ? body.status : "online";
      device.lastHeartbeatAt = now();
      device.updatedAt = now();
      return res.status(200).json({ ok: true, device });
    }

    if (path === "/v1/integrations" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      return res.status(200).json({
        integrations: db.integrations
          .filter((i) => i.organizationId === userJwt!.organizationId)
          .map(({ apiKeyHash: _h, ...rest }) => rest),
      });
    }

    if (path === "/v1/integrations" && method === "POST") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const raw = `aicam_${randomBytes(24).toString("hex")}`;
      const integration = {
        id: randomUUID(),
        organizationId: userJwt.organizationId,
        name: body.name || "Integration",
        kind: body.kind || "zivra",
        apiKeyHash: createHash("sha256").update(raw).digest("hex"),
        apiKeyPrefix: raw.slice(0, 14),
        baseUrl: body.baseUrl || null,
        webhookUrl: body.webhookUrl || null,
        enabled: body.enabled !== false,
        config: body.config || {},
        createdAt: now(),
        updatedAt: now(),
      };
      db.integrations.push(integration);
      const { apiKeyHash: _h, ...safe } = integration;
      return res.status(201).json({
        integration: safe,
        apiKey: raw,
        note: "Store this API key now — it will not be shown again.",
      });
    }

    if (path === "/v1/events" && method === "GET") {
      if (!userJwt) return res.status(401).json({ message: "Missing bearer token" });
      return res.status(200).json({
        events: db.events
          .filter((e) => e.organizationId === userJwt!.organizationId)
          .slice(-100)
          .reverse(),
      });
    }

    return res.status(404).json({ message: `No route ${method} ${path}` });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: err instanceof Error ? err.message : "Server error" });
  }
}
