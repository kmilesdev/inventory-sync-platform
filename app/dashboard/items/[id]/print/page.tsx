import { prisma } from '@/lib/db'
import { notFound } from 'next/navigation'
import PrintLabel from './print-label'

interface Props {
  params: Promise<{ id: string }>
}

export default async function PrintLabelPage({ params }: Props) {
  const { id } = await params
  
  const item = await prisma.item.findUnique({
    where: { id },
    include: { location: true },
  })

  if (!item) {
    notFound()
  }

  return <PrintLabel item={item} />
}
