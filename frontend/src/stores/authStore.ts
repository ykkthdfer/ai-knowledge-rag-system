import { create } from 'zustand'
import type { User } from '@/types'
import { authApi } from '@/api'

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  initLoading: boolean
  login: (user: User, token: string) => void
  logout: () => void
  initAuth: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: !!localStorage.getItem('token'),
  initLoading: true,

  login: (user, token) => {
    localStorage.setItem('token', token)
    set({ user, token, isAuthenticated: true })
  },

  logout: () => {
    localStorage.removeItem('token')
    set({ user: null, token: null, isAuthenticated: false })
  },

  initAuth: async () => {
    const token = localStorage.getItem('token')
    if (!token) {
      set({ initLoading: false })
      return
    }
    try {
      const res = await authApi.getCurrentUser()
      if (res.code === 200 && res.data) {
        set({ user: res.data, isAuthenticated: true, initLoading: false })
      } else {
        localStorage.removeItem('token')
        set({ user: null, token: null, isAuthenticated: false, initLoading: false })
      }
    } catch {
      localStorage.removeItem('token')
      set({ user: null, token: null, isAuthenticated: false, initLoading: false })
    }
  },
}))
