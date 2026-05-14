import { Request, Response, NextFunction } from 'express'

export interface AuthRequest extends Request {
  user?: {
    userId: string
    username: string
    role: string
  }
}

// 一期本地运行无需登录认证，默认管理员权限
export function authMiddleware(req: AuthRequest, _res: Response, next: NextFunction) {
  req.user = {
    userId: '1',
    username: 'admin',
    role: 'ADMIN'
  }
  next()
}

export function requireRole(_roles: string[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction) => {
    req.user = req.user || { userId: '1', username: 'admin', role: 'ADMIN' }
    next()
  }
}

export const adminMiddleware = requireRole(['ADMIN'])
