'use client'

import { useState } from 'react'
import { receiveTransfer } from './actions'

export function ReceiveButton({ transferId }: { transferId: string }) {
  const [pending, setPending] = useState(false)

  const handleReceive = async () => {
    setPending(true)
    try {
      await receiveTransfer(transferId)
    } catch (error) {
      console.error('Receive failed:', error)
    } finally {
      setPending(false)
    }
  }

  return (
    <button
      onClick={handleReceive}
      disabled={pending}
      className="text-green-600 hover:text-green-800 font-medium disabled:text-gray-400"
    >
      {pending ? 'Receiving...' : 'Mark Received'}
    </button>
  )
}
