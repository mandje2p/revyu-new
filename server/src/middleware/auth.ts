import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type TokenPayload = { id: string; email: string; /** Super admin ayant ouvert cette session (prise en main). */ imp?: string };

export interface AuthRequest extends Request {
  user?: TokenPayload;
}

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-key-change-me";

export function generateToken(userId: string, email: string): string {
  return jwt.sign({ id: userId, email }, JWT_SECRET, { expiresIn: "7d" });
}

/** Jeton de prise en main d'un compte client par un super admin (courte durée, traçable via `imp`). */
export function generateImpersonationToken(userId: string, email: string, impersonatorId: string): string {
  return jwt.sign({ id: userId, email, imp: impersonatorId }, JWT_SECRET, { expiresIn: "2h" });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    return { id: decoded.id, email: decoded.email, ...(decoded.imp ? { imp: decoded.imp } : {}) };
  } catch {
    return null;
  }
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ error: "No token provided" });
  }

  const user = verifyToken(token);
  if (!user) {
    return res.status(401).json({ error: "Invalid token" });
  }

  req.user = user;
  next();
}
