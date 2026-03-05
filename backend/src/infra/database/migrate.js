import 'dotenv/config'
import { readFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import pg from 'pg'
import { connectionString } from '../../config/database.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const { Client } = pg

const client = new Client({ connectionString })

const migrationsDir = join(__dirname, 'migrations')
const files = readdirSync(migrationsDir)
  .filter(f => f.endsWith('.sql'))
  .sort()

await client.connect()
try {
  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8')
    await client.query(sql)
    console.log(`Migration applied: ${file}`)
  }
} finally {
  await client.end()
}
