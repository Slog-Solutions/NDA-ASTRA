import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z, ZodError, type ZodTypeAny } from "zod";
import { Prisma } from "@prisma/client";
import { logger } from "./logger.js";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export const badRequest = (m: string, d?: unknown) => new HttpError(400, "BAD_REQUEST", m, d);
export const unauthorized = (m = "Authentication required") => new HttpError(401, "UNAUTHENTICATED", m);
export const forbidden = (m = "You do not have permission to perform this action") => new HttpError(403, "FORBIDDEN", m);
export const notFound = (m = "Not found") => new HttpError(404, "NOT_FOUND", m);
export const conflict = (m: string, d?: unknown, code = "CONFLICT") => new HttpError(409, code, m, d);
export const locked = (m: string, d?: unknown) => new HttpError(423, "LOCKED", m, d);
export const unprocessable = (m: string, d?: unknown, code = "UNPROCESSABLE") => new HttpError(422, code, m, d);

export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

/** Parse and validate; throws a 400 with field-level issues. */
export function parse<T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw badRequest("Validation failed", r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
  }
  return r.data;
}

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(25),
  q: z.string().trim().max(100).optional(),
});

export const paged = <T>(items: T[], total: number, page: number, pageSize: number) => ({
  items,
  page,
  pageSize,
  total,
  pages: Math.max(1, Math.ceil(total / pageSize)),
});

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const requestId = req.rid;
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details, requestId } });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ error: { code: "BAD_REQUEST", message: "Validation failed", details: err.issues, requestId } });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002")
      return res.status(409).json({ error: { code: "DUPLICATE", message: "A record with these unique values already exists", requestId } });
    if (err.code === "P2025") return res.status(404).json({ error: { code: "NOT_FOUND", message: "Record not found", requestId } });
    if (err.code === "P2003")
      return res.status(409).json({ error: { code: "REFERENCE", message: "Referenced record does not exist or is in use", requestId } });
  }
  // body-parser / http-errors client errors (payload too large, malformed JSON, unsupported charset …)
  const he = err as { status?: number; statusCode?: number; type?: string };
  const hs = he?.status ?? he?.statusCode;
  if (typeof hs === "number" && hs >= 400 && hs < 500) {
    const code = he.type === "entity.too.large" ? "FILE_TOO_LARGE" : he.type === "entity.parse.failed" ? "BAD_REQUEST" : "BAD_REQUEST";
    return res.status(hs).json({ error: { code, message: he.type === "entity.too.large" ? "The request body is too large" : "The request could not be read", requestId } });
  }
  // Never leak internals: log with correlation id, return generic message.
  logger.error({ err, requestId }, "unhandled error");
  res.status(500).json({ error: { code: "INTERNAL", message: "Unexpected server error. Quote the request id to the administrator.", requestId } });
}
