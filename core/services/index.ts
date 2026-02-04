export { inventoryService } from './inventoryService'
export { holdService } from './holdService'
export { reconcileService } from './reconcileService'

export abstract class BaseService<T> {
  abstract findById(id: string): Promise<T | null>
  abstract findAll(): Promise<T[]>
  abstract create(data: Partial<T>): Promise<T>
  abstract update(id: string, data: Partial<T>): Promise<T>
  abstract delete(id: string): Promise<void>
}
