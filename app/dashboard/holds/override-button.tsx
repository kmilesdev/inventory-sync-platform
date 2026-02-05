'use client'

import { useState } from 'react'
import { overrideHold } from './actions'

export function OverrideButton({ itemId, holdChannel }: { itemId: string; holdChannel: string }) {
  const [showModal, setShowModal] = useState(false)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleOverride = async () => {
    if (!reason.trim()) {
      setError('Override reason is required')
      return
    }

    setPending(true)
    setError(null)
    try {
      await overrideHold(itemId, reason.trim())
      setShowModal(false)
      setReason('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Override failed')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="text-amber-600 hover:text-amber-800 font-medium ml-2"
      >
        Override
      </button>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Manager Override
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              This hold is from the <span className="font-medium">{holdChannel}</span> channel. 
              Overriding will release the hold and allow the item to be sold or reserved by another channel.
            </p>
            
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                {error}
              </div>
            )}

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Override Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter the reason for overriding this hold..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                rows={3}
              />
              <p className="mt-1 text-xs text-gray-500">
                This will be recorded in the audit log.
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowModal(false)
                  setReason('')
                  setError(null)
                }}
                className="px-4 py-2 text-gray-700 hover:text-gray-900"
              >
                Cancel
              </button>
              <button
                onClick={handleOverride}
                disabled={pending}
                className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50"
              >
                {pending ? 'Overriding...' : 'Override Hold'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
