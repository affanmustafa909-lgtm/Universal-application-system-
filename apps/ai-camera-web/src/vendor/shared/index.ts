import { z } from "zod";

export const CAMERA_BRANDS = [
  "generic",
  "onvif",
  "rtsp",
  "hikvision",
  "dahua",
  "axis",
] as const;
export type CameraBrand = (typeof CAMERA_BRANDS)[number];

export const DEVICE_STATUSES = ["online", "offline", "degraded", "pairing"] as const;
export type DeviceStatus = (typeof DEVICE_STATUSES)[number];

export const INTEGRATION_KINDS = ["zivra", "rest_erp", "webhook", "custom"] as const;
export type IntegrationKind = (typeof INTEGRATION_KINDS)[number];

export const ROLES = ["owner", "admin", "operator", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const registerOrgSchema = z.object({
  organizationName: z.string().min(2).max(200),
  countryCode: z.string().min(2).max(8).default("PK"),
  adminName: z.string().min(1).max(120),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8).max(128),
  branchName: z.string().min(1).max(120).default("Main"),
});

export const cameraInputSchema = z.object({
  branchId: z.string().uuid(),
  name: z.string().min(1).max(120),
  brand: z.enum(CAMERA_BRANDS).default("generic"),
  protocol: z.enum(["onvif", "rtsp", "vendor_api", "manual"]).default("rtsp"),
  streamUrl: z.string().max(2000).optional().nullable(),
  host: z.string().max(255).optional().nullable(),
  port: z.number().int().min(1).max(65535).optional().nullable(),
  username: z.string().max(120).optional().nullable(),
  password: z.string().max(120).optional().nullable(),
  enabled: z.boolean().default(true),
  tags: z.array(z.string()).default([]),
  metadata: z.record(z.unknown()).default({}),
});

export const deviceInputSchema = z.object({
  branchId: z.string().uuid(),
  name: z.string().min(1).max(120),
  hostname: z.string().max(255).optional().nullable(),
  localIp: z.string().max(64).optional().nullable(),
  version: z.string().max(64).optional().nullable(),
  capabilities: z.array(z.string()).default(["inference", "rtsp"]),
});

export const integrationInputSchema = z.object({
  name: z.string().min(1).max(120),
  kind: z.enum(INTEGRATION_KINDS).default("zivra"),
  baseUrl: z.string().url().optional().nullable(),
  webhookUrl: z.string().url().optional().nullable(),
  enabled: z.boolean().default(true),
  config: z.record(z.unknown()).default({}),
});

export const integrationEventSchema = z.object({
  type: z.string().min(1).max(120),
  tableRef: z.string().max(64).optional().nullable(),
  cameraId: z.string().uuid().optional().nullable(),
  branchCode: z.string().max(64).optional().nullable(),
  payload: z.record(z.unknown()).default({}),
  occurredAt: z.string().datetime().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterOrgInput = z.infer<typeof registerOrgSchema>;
export type CameraInput = z.infer<typeof cameraInputSchema>;
export type DeviceInput = z.infer<typeof deviceInputSchema>;
export type IntegrationInput = z.infer<typeof integrationInputSchema>;
export type IntegrationEventInput = z.infer<typeof integrationEventSchema>;
