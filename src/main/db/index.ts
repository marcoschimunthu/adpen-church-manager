import BetterSqlite3, { type Database } from 'better-sqlite3'
import { migrate } from './schema'
import { seed } from './seed'

let instance: Database | null = null

export function openDatabase(filePath: string): Database {
  const db = new BetterSqlite3(filePath)
  migrate(db)
  seed(db)
  return db
}

export function initDatabase(filePath: string): Database {
  instance = openDatabase(filePath)
  return instance
}

export function getDb(): Database {
  if (!instance) throw new Error('Base de dados não inicializada')
  return instance
}

export function closeDatabase(): void {
  instance?.close()
  instance = null
}
