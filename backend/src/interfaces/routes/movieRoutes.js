import { importMovies, getMovies, getMovieById } from '../controller/MovieController.js'

export default async function movieRoutes(fastify) {
  fastify.post('/movies/import', importMovies)
  fastify.get('/movies', getMovies)
  fastify.get('/movies/:id', getMovieById)
}
