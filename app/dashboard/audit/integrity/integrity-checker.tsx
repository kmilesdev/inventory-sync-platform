'use client'

import { useState } from 'react'

interface IntegrityResult {
  valid: boolean
  totalEvents: number
  checkedEvents: number
  tamperedEvents: number
  brokenChainAt?: {
    eventId: string
    issue: 'chain_break' | 'hash_mismatch'
    expectedPrevHash: string | null
    actualPrevHash: string | null
    createdAt: string
  }
  genesisEvent?: { id: string; createdAt: string }
  latestEvent?: { id: string; currentHash: string; createdAt: string }
}

export function IntegrityChecker() {
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<IntegrityResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function runCheck() {
    setChecking(true)
    setError(null)
    setResult(null)

    try {
      const res = await fetch('/api/audit/verify', { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        setResult(data)
      } else {
        const data = await res.json()
        setError(data.error || 'Verification failed')
      }
    } catch {
      setError('Network error')
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-medium text-gray-900">Hash Chain Verification</h3>
            <p className="text-sm text-gray-500">
              Checks that each audit event links to the previous event via cryptographic hash
            </p>
          </div>
          <button
            onClick={runCheck}
            disabled={checking}
            className="px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {checking ? 'Verifying...' : 'Run Verification'}
          </button>
        </div>

        {error && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {result && (
          <div className={`p-6 rounded-lg ${result.valid ? 'bg-green-50' : 'bg-red-50'}`}>
            <div className="flex items-center gap-3 mb-4">
              {result.valid ? (
                <>
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-green-800">Chain Verified</h4>
                    <p className="text-green-700">No tampering detected</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-red-800">Chain Broken</h4>
                    <p className="text-red-700">Potential tampering detected</p>
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div>
                <p className="text-xs text-gray-500">Total Events</p>
                <p className="text-xl font-semibold text-gray-900">{result.totalEvents}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Checked</p>
                <p className="text-xl font-semibold text-gray-900">{result.checkedEvents}</p>
              </div>
              {result.tamperedEvents > 0 && (
                <div>
                  <p className="text-xs text-gray-500">Tampered</p>
                  <p className="text-xl font-semibold text-red-600">{result.tamperedEvents}</p>
                </div>
              )}
              {result.genesisEvent && (
                <div>
                  <p className="text-xs text-gray-500">Genesis Event</p>
                  <p className="text-sm font-medium text-gray-900">
                    {new Date(result.genesisEvent.createdAt).toLocaleDateString()}
                  </p>
                </div>
              )}
              {result.latestEvent && (
                <div>
                  <p className="text-xs text-gray-500">Latest Event</p>
                  <p className="text-sm font-medium text-gray-900">
                    {new Date(result.latestEvent.createdAt).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>

            {result.brokenChainAt && (
              <div className="mt-4 p-4 bg-white rounded-lg border border-red-200">
                <h5 className="font-medium text-red-800 mb-2">
                  {result.brokenChainAt.issue === 'hash_mismatch' ? 'Hash Mismatch (Tampered Data)' : 'Chain Break'} Detected:
                </h5>
                <dl className="text-sm space-y-1">
                  <div className="flex gap-2">
                    <dt className="text-gray-500">Event ID:</dt>
                    <dd className="font-mono text-gray-900">{result.brokenChainAt.eventId}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-gray-500">Expected Hash:</dt>
                    <dd className="font-mono text-gray-900 break-all">
                      {result.brokenChainAt.expectedPrevHash || '(genesis)'}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-gray-500">Actual Hash:</dt>
                    <dd className="font-mono text-gray-900 break-all">
                      {result.brokenChainAt.actualPrevHash || '(null)'}
                    </dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="text-gray-500">Timestamp:</dt>
                    <dd className="text-gray-900">
                      {new Date(result.brokenChainAt.createdAt).toLocaleString()}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {result.latestEvent && result.valid && (
              <div className="mt-4 p-3 bg-white rounded-lg border border-green-200">
                <p className="text-xs text-gray-500 mb-1">Latest Hash</p>
                <p className="font-mono text-xs text-gray-700 break-all">
                  {result.latestEvent.currentHash}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
