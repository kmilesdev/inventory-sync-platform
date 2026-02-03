import Link from 'next/link'

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24">
      <h1 className="text-4xl font-bold text-gray-900 mb-8">
        Admin Dashboard
      </h1>
      <p className="text-gray-600 mb-8 text-center max-w-md">
        Full-stack TypeScript application with Next.js, Prisma, and Redis
      </p>
      <Link
        href="/dashboard"
        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
      >
        Go to Dashboard
      </Link>
    </main>
  )
}
