import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import { generateToken } from '../utils/jwt'

interface LoginRequestBody {
  username: string
  password: string
}

export const login = async (req: Request<{}, {}, LoginRequestBody>, res: Response) => {
  try {
    const { username, password } = req.body

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: '用户名和密码不能为空'
        },
        timestamp: new Date().toISOString()
      })
    }

    if (username === 'admin' && password === 'admin123') {
      const token = generateToken({
        userId: '1',
        username: 'admin',
        role: 'ADMIN'
      })

      return res.json({
        success: true,
        data: {
          user: {
            id: '1',
            username: 'admin',
            email: 'admin@example.com',
            role: 'ADMIN'
          },
          token
        },
        timestamp: new Date().toISOString()
      })
    }

    return res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_CREDENTIALS',
        message: '用户名或密码错误'
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Login error:', error)
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务器内部错误'
      },
      timestamp: new Date().toISOString()
    })
  }
}
