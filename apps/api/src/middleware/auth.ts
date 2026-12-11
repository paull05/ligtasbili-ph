import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

export type StaffRole = 'ADMIN' | 'MODERATOR';

export interface TokenPayload {
  sub: string;
  email: string;
  fullName: string;
  role: StaffRole;
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Moderator authentication required.'));
    return;
  }
  try {
    const decoded = jwt.verify(header.slice(7).trim(), env.JWT_ACCESS_SECRET) as TokenPayload;
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      fullName: decoded.fullName,
      role: decoded.role,
    };
    next();
  } catch {
    next(new AppError(401, 'TOKEN_EXPIRED', 'Session expired. Please sign in again.'));
  }
}

export function requireRole(...roles: StaffRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action.'));
      return;
    }
    next();
  };
}
