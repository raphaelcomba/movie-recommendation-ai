import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { MovieRepository } from '../../infra/repositories/MovieRepository.js'
import { InsertMovies } from '../../application/useCases/InsertMovies.js'
import { GetMovies } from '../../application/useCases/GetMovies.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const MOVIES_JSON_PATH = join(__dirname, '../../../../frontend/data/movies.json')

function makeUseCases(pg) {
  const repository = new MovieRepository(pg)
  return {
    insertMovies: new InsertMovies(repository),
    getMovies: new GetMovies(repository),
  }
}

export async function importMovies(request, reply) {
  const movies = JSON.parse(readFileSync(MOVIES_JSON_PATH, 'utf8'))
  const { insertMovies } = makeUseCases(this.pg)
  const result = await insertMovies.execute(movies)
  return reply.code(201).send(result)
}

export async function getMovies(request, reply) {
  const limit = Number(request.query.limit) || 20
  const offset = Number(request.query.offset) || 0
  const { getMovies } = makeUseCases(this.pg)
  const movies = await getMovies.execute({ limit, offset })
  return reply.send({ data: movies, limit, offset })
}

export async function getMovieById(request, reply) {
  const id = Number(request.params.id)
  const { getMovies } = makeUseCases(this.pg)
  try {
    const movie = await getMovies.executeById(id)
    return reply.send(movie)
  } catch (err) {
    return reply.code(err.statusCode ?? 500).send({ message: err.message })
  }
}
