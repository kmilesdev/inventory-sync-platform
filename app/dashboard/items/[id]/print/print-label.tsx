'use client'

import { useEffect, useRef } from 'react'

interface Item {
  id: string
  sku: string
  title: string
  price: { toString(): string }
  size: string | null
  category: string | null
  conditionGrade: string | null
  location: { id: string; name: string }
}

export default function PrintLabel({ item }: { item: Item }) {
  const qrRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const renderQR = async () => {
      if (!qrRef.current) return
      
      const QRCode = (await import('qrcode')).default
      const canvas = document.createElement('canvas')
      
      const qrData = JSON.stringify({
        id: item.id,
        sku: item.sku,
        loc: item.location.id,
      })
      
      await QRCode.toCanvas(canvas, qrData, {
        width: 150,
        margin: 2,
      })
      
      qrRef.current.innerHTML = ''
      qrRef.current.appendChild(canvas)
    }

    renderQR()
  }, [item])

  const handlePrint = () => {
    window.print()
  }

  return (
    <div>
      <div className="print:hidden mb-6 flex justify-between items-center">
        <h1 className="text-2xl font-semibold text-gray-900">Print Label</h1>
        <div className="space-x-4">
          <button
            onClick={() => window.history.back()}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Back
          </button>
          <button
            onClick={handlePrint}
            className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Print Label
          </button>
        </div>
      </div>

      <div id="print-label-content" className="bg-white rounded-lg shadow-sm p-8 print:shadow-none print:p-4">
        <div className="border-2 border-dashed border-gray-300 p-6 print:border-solid print:border-black">
          <div className="flex justify-between items-start">
            <div className="flex-1">
              <div className="text-3xl font-bold font-mono tracking-wider mb-2">
                {item.sku}
              </div>
              
              <div className="text-lg font-medium text-gray-800 mb-4">
                {item.title}
              </div>

              <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                <div>
                  <span className="text-gray-500">Size:</span>{' '}
                  <span className="font-medium">{item.size || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-500">Category:</span>{' '}
                  <span className="font-medium">{item.category || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-500">Condition:</span>{' '}
                  <span className="font-medium">{item.conditionGrade || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-gray-500">Location:</span>{' '}
                  <span className="font-medium">{item.location.name}</span>
                </div>
              </div>

              <div className="mt-4 text-2xl font-bold text-green-700">
                ${parseFloat(item.price.toString()).toFixed(2)}
              </div>
            </div>

            <div className="ml-6 flex flex-col items-center">
              <div ref={qrRef} className="bg-gray-100 w-[150px] h-[150px] flex items-center justify-center">
                <span className="text-gray-400 text-sm">Loading QR...</span>
              </div>
              <div className="mt-2 text-xs text-gray-500 font-mono">
                {item.id.slice(0, 12)}...
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-gray-200 print:border-gray-400">
            <div className="flex justify-between text-xs text-gray-500">
              <span>Item ID: {item.id}</span>
              <span>Location: {item.location.name}</span>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #print-label-content,
          #print-label-content * {
            visibility: visible;
          }
          #print-label-content {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  )
}
