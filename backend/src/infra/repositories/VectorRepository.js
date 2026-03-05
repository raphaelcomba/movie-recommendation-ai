export class VectorRepository {
  #pg

  constructor(pg) {
    this.#pg = pg
  }

  async saveSession(metadata) {
    const { rows } = await this.#pg.query(
      `INSERT INTO training_sessions (metadata) VALUES ($1) RETURNING id`,
      [JSON.stringify(metadata)]
    )
    return rows[0].id
  }

  async saveVectors(sessionId, movieVectors) {
    const CHUNK_SIZE = 500
    let inserted = 0

    for (let i = 0; i < movieVectors.length; i += CHUNK_SIZE) {
      const chunk = movieVectors.slice(i, i + CHUNK_SIZE)
      const placeholders = chunk.map((_, j) => {
        const base = j * 3
        return `($${base + 1}, $${base + 2}, $${base + 3})`
      }).join(', ')

      const values = chunk.flatMap(({ movie_id, encoding }) => [
        sessionId,
        movie_id,
        encoding
      ])

      const { rowCount } = await this.#pg.query(
        `INSERT INTO movie_vectors (session_id, movie_id, encoding) VALUES ${placeholders}`,
        values
      )
      inserted += rowCount
    }

    return inserted
  }

  async getLatestVectors() {
    const { rows: sessions } = await this.#pg.query(
      `SELECT id, trained_at, metadata FROM training_sessions ORDER BY id DESC LIMIT 1`
    )

    if (!sessions.length) return null

    const session = sessions[0]

    const { rows: vectors } = await this.#pg.query(
      `SELECT movie_id, encoding FROM movie_vectors WHERE session_id = $1`,
      [session.id]
    )

    return {
      sessionId: session.id,
      trainedAt: session.trained_at,
      metadata: session.metadata,
      vectors
    }
  }
}
