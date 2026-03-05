import fp from 'fastify-plugin'
import pg from '@fastify/postgres'
import { connectionString } from '../../config/database.js'

async function postgresPlugin(fastify) {
  fastify.register(pg, { connectionString })
}

export default fp(postgresPlugin, { name: 'postgres' })
