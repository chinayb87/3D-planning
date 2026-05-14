import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import bcrypt from 'bcryptjs'

export const getAllUsers = async (req: AuthRequest, res: Response) => {
  try {
    const users = await (globalThis as any).prisma?.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: { createdAt: 'desc' }
    }) || []

    res.json({
      success: true,
      data: { users },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get all users error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '获取用户列表失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const getUserById = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    const user = await (globalThis as any).prisma?.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    })

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: '用户不存在'
        },
        timestamp: new Date().toISOString()
      })
    }

    res.json({
      success: true,
      data: { user },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get user by id error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '获取用户信息失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const createUser = async (req: AuthRequest, res: Response) => {
  try {
    const { username, password, email, role = 'USER' } = req.body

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

    const existingUser = await (globalThis as any).prisma?.user.findUnique({
      where: { username }
    })

    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'USER_EXISTS',
          message: '用户名已存在'
        },
        timestamp: new Date().toISOString()
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await (globalThis as any).prisma?.user.create({
      data: {
        username,
        password: hashedPassword,
        email,
        role,
        isActive: true
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true
      }
    })

    res.json({
      success: true,
      data: { user },
      message: '用户创建成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Create user error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '创建用户失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const updateUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { username, email, role, isActive } = req.body

    const existingUser = await (globalThis as any).prisma?.user.findUnique({
      where: { id }
    })

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: '用户不存在'
        },
        timestamp: new Date().toISOString()
      })
    }

    if (username && username !== existingUser.username) {
      const duplicateUser = await (globalThis as any).prisma?.user.findUnique({
        where: { username }
      })

      if (duplicateUser) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'USER_EXISTS',
            message: '用户名已存在'
          },
          timestamp: new Date().toISOString()
        })
      }
    }

    const user = await (globalThis as any).prisma?.user.update({
      where: { id },
      data: {
        ...(username && { username }),
        ...(email !== undefined && { email }),
        ...(role && { role }),
        ...(isActive !== undefined && { isActive })
      },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      }
    })

    res.json({
      success: true,
      data: { user },
      message: '用户更新成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Update user error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '更新用户失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const updateUserPassword = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { password } = req.body

    if (!password) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FIELD',
          message: '密码不能为空'
        },
        timestamp: new Date().toISOString()
      })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    await (globalThis as any).prisma?.user.update({
      where: { id },
      data: { password: hashedPassword }
    })

    res.json({
      success: true,
      message: '密码更新成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Update password error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '更新密码失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params

    if (req.user?.userId === id) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'CANNOT_DELETE_SELF',
          message: '不能删除自己的账户'
        },
        timestamp: new Date().toISOString()
      })
    }

    const user = await (globalThis as any).prisma?.user.findUnique({
      where: { id }
    })

    if (!user) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: '用户不存在'
        },
        timestamp: new Date().toISOString()
      })
    }

    await (globalThis as any).prisma?.user.delete({
      where: { id }
    })

    res.json({
      success: true,
      message: '用户删除成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Delete user error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '删除用户失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}
