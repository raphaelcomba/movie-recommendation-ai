CREATE TABLE IF NOT EXISTS movies (
    id          INTEGER PRIMARY KEY,
    title       TEXT NOT NULL,
    year        TEXT,
    certificate TEXT,
    duration    TEXT,
    genre       TEXT,
    rating      DECIMAL(3,1),
    description TEXT,
    stars       TEXT,
    votes       TEXT,
    created_at  TIMESTAMP DEFAULT NOW()
);
