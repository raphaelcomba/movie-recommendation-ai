CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS training_sessions (
    id         SERIAL PRIMARY KEY,
    trained_at TIMESTAMP DEFAULT NOW(),
    metadata   JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS movie_vectors (
    id         SERIAL PRIMARY KEY,
    session_id INTEGER NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
    movie_id   INTEGER NOT NULL REFERENCES movies(id),
    encoding   real[] NOT NULL
);
