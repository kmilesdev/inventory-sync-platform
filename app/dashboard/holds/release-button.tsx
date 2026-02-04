'use client'

import { useState } from 'react'
import { releaseHold } from './actions'

export function ReleaseButton({ itemId }: { itemId: string }) {
  const [pending, setPending] = useState(false)

  const handleRelease = async () => {
    if (!confirm('Are you sure you want to release this hold?')) return

    setPending(true)
    try {
      await releaseHold(itemId)
    } catch (error) {
      console.error('Release failed:', error)
    } finally {
      setPending(false)
    }
  }

  return (
    <button
      onClick={handleRelease}
      disabled={pending}
      className="text-red-600 hover:text-red-800 font-medium disabled:text-gray-400"
    >
      {pending ? 'Releasing...' : 'Release'}
    </button>
  )
}
