import { PrismaClient, ItemStatus, InventoryEventType } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  const org = await prisma.org.upsert({
    where: { slug: 'demo-resale' },
    update: {},
    create: {
      id: 'org-demo-resale',
      name: 'Demo Resale Co',
      slug: 'demo-resale',
    },
  })

  console.log('Seeded org:', org)

  const location1 = await prisma.location.upsert({
    where: { id: 'loc-warehouse-main' },
    update: {},
    create: {
      id: 'loc-warehouse-main',
      name: 'Main Warehouse',
      orgId: org.id,
      externalSystem: 'shopify',
      externalId: 'loc_12345',
    },
  })

  const location2 = await prisma.location.upsert({
    where: { id: 'loc-store-downtown' },
    update: {},
    create: {
      id: 'loc-store-downtown',
      name: 'Downtown Store',
      orgId: org.id,
      externalSystem: 'shopify',
      externalId: 'loc_12346',
    },
  })

  const location3 = await prisma.location.upsert({
    where: { id: 'loc-store-mall' },
    update: {},
    create: {
      id: 'loc-store-mall',
      name: 'Mall Location',
      orgId: org.id,
      externalSystem: 'shopify',
      externalId: 'loc_12347',
    },
  })

  console.log('Seeded locations:', { location1, location2, location3 })

  const items = [
    { sku: 'NIKE-AJ1-BLK-10', title: 'Nike Air Jordan 1 Black', category: 'Sneakers', size: '10', condition: 'New', price: 189.99, cost: 120.00, locationId: location1.id },
    { sku: 'NIKE-AJ1-WHT-9', title: 'Nike Air Jordan 1 White', category: 'Sneakers', size: '9', condition: 'New', price: 179.99, cost: 115.00, locationId: location1.id },
    { sku: 'ADIDAS-YZY-350-8', title: 'Adidas Yeezy 350 V2', category: 'Sneakers', size: '8', condition: 'Like New', price: 299.99, cost: 200.00, locationId: location1.id },
    { sku: 'SUPREME-BOX-L', title: 'Supreme Box Logo Hoodie', category: 'Apparel', size: 'L', condition: 'New', price: 450.00, cost: 280.00, locationId: location2.id },
    { sku: 'SUPREME-TEE-M', title: 'Supreme Classic Tee', category: 'Apparel', size: 'M', condition: 'Good', price: 89.99, cost: 45.00, locationId: location2.id },
    { sku: 'LV-WALLET-BLK', title: 'Louis Vuitton Wallet', category: 'Accessories', size: null, condition: 'Excellent', price: 599.99, cost: 400.00, locationId: location2.id },
    { sku: 'GUCCI-BELT-34', title: 'Gucci GG Belt', category: 'Accessories', size: '34', condition: 'New', price: 450.00, cost: 320.00, locationId: location3.id },
    { sku: 'ROLEX-SUB-42', title: 'Rolex Submariner', category: 'Watches', size: '42mm', condition: 'Excellent', price: 12999.99, cost: 9500.00, locationId: location3.id },
    { sku: 'NB-550-WHT-11', title: 'New Balance 550 White', category: 'Sneakers', size: '11', condition: 'New', price: 149.99, cost: 90.00, locationId: location3.id },
    { sku: 'VINTAGE-LEVIS-32', title: 'Vintage Levis 501', category: 'Apparel', size: '32', condition: 'Good', price: 120.00, cost: 40.00, locationId: location1.id },
  ]

  for (const itemData of items) {
    const item = await prisma.item.upsert({
      where: { sku: itemData.sku },
      update: {},
      create: {
        sku: itemData.sku,
        title: itemData.title,
        category: itemData.category,
        size: itemData.size,
        condition: itemData.condition,
        price: itemData.price,
        cost: itemData.cost,
        status: ItemStatus.IN_STOCK,
        locationId: itemData.locationId,
      },
    })

    await prisma.inventoryEvent.create({
      data: {
        type: InventoryEventType.CREATED,
        itemId: item.id,
        locationId: item.locationId,
        source: 'seed',
        metadata: { note: 'Initial seed data' },
      },
    })

    console.log(`Seeded item: ${item.title} at ${itemData.locationId}`)
  }

  const adminPasswordHash = await bcrypt.hash('admin123', 10)
  const managerPasswordHash = await bcrypt.hash('manager123', 10)

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      name: 'Admin User',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      orgId: org.id,
    },
  })

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@example.com' },
    update: {},
    create: {
      email: 'manager@example.com',
      name: 'Manager User',
      passwordHash: managerPasswordHash,
      role: 'MANAGER',
      orgId: org.id,
    },
  })

  console.log('Seeded users:', { adminUser, managerUser })
  console.log('')
  console.log('=== Login Credentials ===')
  console.log('Admin:   admin@example.com / admin123')
  console.log('Manager: manager@example.com / manager123')
  console.log('')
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
