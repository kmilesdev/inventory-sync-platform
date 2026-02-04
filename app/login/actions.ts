'use server'

import { login, logout } from '@/lib/auth'

export async function loginAction(email: string, password: string) {
  return login(email, password)
}

export async function logoutAction() {
  await logout()
  return { success: true }
}
