import { getIronSession, SessionOptions } from 'iron-session'
import { cookies } from 'next/headers'
import { getConfig } from './config'

export interface SessionData {
  userId?: string
  email?: string
  role?: string
  orgId?: string
  isLoggedIn: boolean
}

const defaultSession: SessionData = {
  isLoggedIn: false,
}

function getSessionOptions(): SessionOptions {
  const config = getConfig()
  return {
    password: config.app.sessionSecret || 'complex_password_at_least_32_characters_long',
    cookieName: 'inventory_session',
    cookieOptions: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
    },
  }
}

export async function getSession() {
  const cookieStore = await cookies()
  return getIronSession<SessionData>(cookieStore, getSessionOptions())
}

export async function createSession(userId: string, email: string, role: string, orgId: string) {
  const session = await getSession()
  session.userId = userId
  session.email = email
  session.role = role
  session.orgId = orgId
  session.isLoggedIn = true
  await session.save()
}

export async function destroySession() {
  const session = await getSession()
  session.destroy()
}

export { defaultSession }
