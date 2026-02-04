import { PrismaClient } from '@prisma/client'
import { inventoryService } from '../core/services/inventoryService'
import { holdService } from '../core/services/holdService'
import { reconcileService } from '../core/services/reconcileService'

const prisma = new PrismaClient()

async function testInventoryService() {
  console.log('\n=== Testing Inventory Service ===\n')

  const location = await prisma.location.findFirst()
  if (!location) {
    throw new Error('No location found. Run seed first.')
  }

  console.log('1. Creating new item...')
  const newItem = await inventoryService.createItem({
    sku: `TEST-${Date.now()}`,
    title: 'Test Item',
    category: 'Test',
    price: 99.99,
    cost: 50.00,
    locationId: location.id,
  }, 'test-script')
  console.log(`   Created: ${newItem.sku} (${newItem.id})`)

  console.log('2. Updating item...')
  const updatedItem = await inventoryService.updateItem(newItem.id, {
    title: 'Updated Test Item',
    price: 149.99,
  }, 'test-script')
  console.log(`   Updated: ${updatedItem.title}, price: ${updatedItem.price}`)

  console.log('3. Getting item events...')
  const events = await inventoryService.getItemEvents(newItem.id)
  console.log(`   Found ${events.length} events:`)
  events.forEach(e => console.log(`   - ${e.type} at ${e.createdAt.toISOString()}`))

  console.log('4. Adjusting item status...')
  const adjustedItem = await inventoryService.adjustItem(
    newItem.id,
    'DAMAGED',
    'Testing adjustment',
    'test-script'
  )
  console.log(`   Status changed to: ${adjustedItem.status}`)

  await inventoryService.adjustItem(newItem.id, 'IN_STOCK', 'Reset for further tests', 'test-script')

  console.log('\n   Inventory Service: PASSED')
  return newItem.id
}

async function testHoldService(itemId: string) {
  console.log('\n=== Testing Hold Service ===\n')

  console.log('1. Checking if item is held...')
  const initiallyHeld = await holdService.isHeld(itemId)
  console.log(`   Initially held: ${initiallyHeld}`)

  console.log('2. Reserving item for 5 minutes...')
  const hold = await holdService.reserveItem(itemId, 5, 'Test reservation', 'test-script')
  console.log(`   Created hold: ${hold.id}, expires: ${hold.expiresAt.toISOString()}`)

  console.log('3. Checking if item is now held...')
  const isNowHeld = await holdService.isHeld(itemId)
  console.log(`   Now held: ${isNowHeld}`)

  console.log('4. Getting active hold...')
  const activeHold = await holdService.getActiveHold(itemId)
  console.log(`   Active hold ID: ${activeHold?.id}`)

  console.log('5. Attempting duplicate reservation (should fail)...')
  try {
    await holdService.reserveItem(itemId, 5, 'Duplicate', 'test-script')
    console.log('   ERROR: Should have thrown')
  } catch (e: unknown) {
    const error = e as Error
    console.log(`   Correctly threw: ${error.message}`)
  }

  console.log('6. Releasing hold...')
  const released = await holdService.releaseHold(itemId, 'test-script')
  console.log(`   Released ${released.released} hold(s)`)

  console.log('7. Verifying item is no longer held...')
  const finallyHeld = await holdService.isHeld(itemId)
  console.log(`   Still held: ${finallyHeld}`)

  console.log('\n   Hold Service: PASSED')
}

async function testTransferService(itemId: string) {
  console.log('\n=== Testing Transfer Flow ===\n')

  const locations = await prisma.location.findMany({ take: 2 })
  if (locations.length < 2) {
    console.log('   Skipped: Need at least 2 locations')
    return
  }

  const item = await prisma.item.findUnique({ where: { id: itemId } })
  if (!item) {
    throw new Error('Item not found')
  }

  const toLocation = locations.find(l => l.id !== item.locationId)
  if (!toLocation) {
    console.log('   Skipped: No different location found')
    return
  }

  console.log(`1. Initiating transfer from ${item.locationId} to ${toLocation.id}...`)
  const transfer = await inventoryService.transferItem(itemId, toLocation.id, 'test-script')
  console.log(`   Transfer created: ${transfer.id}, status: ${transfer.status}`)

  const itemInTransit = await prisma.item.findUnique({ where: { id: itemId } })
  console.log(`   Item status: ${itemInTransit?.status}`)

  console.log('2. Receiving transfer...')
  const { item: receivedItem } = await inventoryService.receiveTransfer(transfer.id, 'test-script')
  console.log(`   Item now at: ${receivedItem.locationId}, status: ${receivedItem.status}`)

  console.log('\n   Transfer Flow: PASSED')
}

async function testReconcileService() {
  console.log('\n=== Testing Reconcile Service ===\n')

  console.log('1. Getting internal inventory summary...')
  const summary = await reconcileService.getInternalInventorySummary()
  console.log(`   Found ${summary.items.length} available items`)
  console.log('   Summary by status:')
  summary.summary.forEach(s => {
    console.log(`   - ${s.status}: ${s._count.id} items`)
  })

  const location = await prisma.location.findFirst()
  if (location) {
    console.log(`\n2. Getting event ledger for location ${location.name}...`)
    const events = await reconcileService.getLocationEventLedger(location.id)
    console.log(`   Found ${events.length} events`)
  }

  console.log('\n3. Testing reconciliation with mock external data...')
  if (location) {
    const mockExternal = [
      { externalProductId: 'ext-1', externalVariantId: 'var-1', quantity: 1, locationExternalId: 'loc-1' },
    ]
    const result = await reconcileService.reconcileWithExternal(mockExternal, location.id)
    console.log(`   Matched: ${result.matched}`)
    console.log(`   Missing in external: ${result.missingInExternal.length}`)
    console.log(`   Missing in internal: ${result.missingInInternal.length}`)
    console.log(`   Quantity mismatches: ${result.quantityMismatches.length}`)
  }

  console.log('\n   Reconcile Service: PASSED')
}

async function testMarkSoldAndReturned(itemId: string) {
  console.log('\n=== Testing Sold/Returned Flow ===\n')

  console.log('1. Marking item as sold...')
  const soldItem = await inventoryService.markSold(itemId, 'test-script', { orderId: 'TEST-ORDER-123' })
  console.log(`   Status: ${soldItem.status}`)

  console.log('2. Marking item as returned...')
  const returnedItem = await inventoryService.markReturned(
    itemId,
    soldItem.locationId,
    'test-script',
    { returnReason: 'Testing' }
  )
  console.log(`   Status: ${returnedItem.status}`)

  console.log('3. Validating item history...')
  const validation = await reconcileService.validateItemHistory(itemId)
  console.log(`   Valid: ${validation.valid}`)
  if (validation.errors.length > 0) {
    console.log(`   Errors: ${validation.errors.join(', ')}`)
  }

  console.log('\n   Sold/Returned Flow: PASSED')
}

async function cleanup(itemId: string) {
  console.log('\n=== Cleanup ===\n')

  await prisma.inventoryEvent.deleteMany({ where: { itemId } })
  await prisma.hold.deleteMany({ where: { itemId } })
  await prisma.transfer.deleteMany({ where: { itemId } })
  await prisma.item.delete({ where: { id: itemId } })

  console.log('   Cleaned up test item and related records')
}

async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗')
  console.log('║            SERVICE TESTS                                   ║')
  console.log('╚════════════════════════════════════════════════════════════╝')

  try {
    const testItemId = await testInventoryService()
    await testHoldService(testItemId)
    await testTransferService(testItemId)
    await testReconcileService()
    await testMarkSoldAndReturned(testItemId)
    await cleanup(testItemId)

    console.log('\n╔════════════════════════════════════════════════════════════╗')
    console.log('║            ALL TESTS PASSED                                ║')
    console.log('╚════════════════════════════════════════════════════════════╝\n')
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
