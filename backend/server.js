import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import postgresPlugin from './src/infra/database/postgres.js'
import movieRoutes from './src/interfaces/routes/movieRoutes.js'
import vectorRoutes from './src/interfaces/routes/vectorRoutes.js'

const fastify = Fastify({ logger: true })

fastify.register(cors, { origin: '*' })
fastify.register(postgresPlugin)
fastify.register(movieRoutes)
fastify.register(vectorRoutes)

fastify.get('/health', async () => {
  const client = await fastify.pg.connect()
  try {
    await client.query('SELECT 1')
    return { status: 'ok', database: 'connected' }
  } finally {
    client.release()
  }
})

const port = Number(process.env.PORT) || 3001

fastify.listen({ port, host: '0.0.0.0' }, (err) => {
  if (err) {
    fastify.log.error(err)
    process.exit(1)
  }
})
