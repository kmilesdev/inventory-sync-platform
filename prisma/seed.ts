import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  const product1 = await prisma.product.upsert({
    where: { sku: 'SAMPLE-001' },
    update: {},
    create: {
      title: 'Sample Product 1',
      description: 'This is a sample product for testing',
      sku: 'SAMPLE-001',
      price: 29.99,
      inventory: 100,
      source: 'internal',
    },
  })

  const product2 = await prisma.product.upsert({
    where: { sku: 'SAMPLE-002' },
    update: {},
    create: {
      title: 'Sample Product 2',
      description: 'Another sample product',
      sku: 'SAMPLE-002',
      price: 49.99,
      inventory: 50,
      source: 'internal',
    },
  })

  const customer = await prisma.customer.upsert({
    where: { email: 'test@example.com' },
    update: {},
    create: {
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      source: 'internal',
    },
  })

  console.log('Seeded products:', { product1, product2 })
  console.log('Seeded customer:', customer)
  console.log('Database seeding completed!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
