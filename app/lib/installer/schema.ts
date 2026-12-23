import { z } from "zod";

const portSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "端口必须为数字")
  .transform((v) => Number(v))
  .refine((v) => v >= 1 && v <= 65535, "端口范围应为 1-65535")
  .transform((v) => String(v));

export const installDraftSchema = z.object({
  step: z.number().int().min(1).max(3),
  db_host: z.string().trim().min(1, "数据库地址不能为空"),
  db_port: portSchema,
  db_user: z.string().trim().min(1, "数据库用户名不能为空"),
  db_name: z
    .string()
    .trim()
    .min(1, "数据库名称不能为空")
    .regex(/^[A-Za-z0-9_]+$/, "数据库名称仅允许字母/数字/下划线"),

  site_name: z.string().trim().min(1, "站点名称不能为空"),
  site_url: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^https?:\/\//.test(v), "站点 URL 必须以 http(s):// 开头"),

  admin_user: z
    .string()
    .trim()
    .min(1, "管理员用户名不能为空")
    .regex(/^[A-Za-z0-9._-]+$/, "管理员用户名仅允许字母/数字/._-"),
  admin_email: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "邮箱格式不正确"),
});

export const installDraftLooseSchema = z.object({
  step: z.number().int().min(1).max(3),
  db_host: z.string().optional(),
  db_port: z.string().optional(),
  db_user: z.string().optional(),
  db_name: z.string().optional(),
  site_name: z.string().optional(),
  site_url: z.string().optional(),
  admin_user: z.string().optional(),
  admin_email: z.string().optional(),
});

export const installRequestSchema = installDraftSchema.extend({
  step: z.number().int().min(1).max(3).optional(),
  db_pass: z.string().optional().default(""),
  admin_pass: z
    .string()
    .min(8, "管理员密码至少 8 位")
    .max(128, "管理员密码过长"),
});

export type InstallDraft = z.infer<typeof installDraftSchema>;
export type InstallRequest = z.infer<typeof installRequestSchema>;
export type InstallDraftLoose = z.infer<typeof installDraftLooseSchema>;
