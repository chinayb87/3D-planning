import { create } from 'zustand'

interface AppState {
  // 一期本地运行默认管理员权限，无需登录
  isAdmin: boolean
  currentProductCode: string | null
  setCurrentProductCode: (code: string | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  isAdmin: true,
  currentProductCode: null,
  setCurrentProductCode: (code) => set({ currentProductCode: code }),
}))
