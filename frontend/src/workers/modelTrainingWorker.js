import 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
import { workerEvents } from '../events/constants.js';
let _globalCtx = {};
let _model = null

const WEIGHTS = {
    genre: 0.4,
    certificate: 0.3,
    rating: 0.2,
    age: 0.1,
};


// 🔢 Normalize continuous values (rating, age) to 0–1 range
// Why? Keeps all features balanced so no one dominates training
// Formula: (val - min) / (max - min)
// Example: rating=8.5, minRating=1, maxRating=10 → 0.83
const normalize = (value, min, max) => (value - min) / ((max - min) || 1)

function makeContext(movies, users) {
    const ages = users.map(u => u.age)
    const ratings = movies.map(m => m.rating)

    const minAge = Math.min(...ages)
    const maxAge = Math.max(...ages)

    const minRating = Math.min(...ratings)
    const maxRating = Math.max(...ratings)

    // Use first genre as primary genre for each movie
    const primaryGenre = (movie) => (movie.genre || 'Unknown').split(',')[0].trim()

    const certificates = [...new Set(movies.map(m => m.certificate || 'Unknown'))]
    const genres = [...new Set(movies.map(m => primaryGenre(m)))]

    const certificatesIndex = Object.fromEntries(
        certificates.map((cert, index) => [cert, index])
    )
    const genresIndex = Object.fromEntries(
        genres.map((genre, index) => [genre, index])
    )

    // Compute average age of users who watched each movie
    const midAge = (minAge + maxAge) / 2
    const ageSums = {}
    const ageCounts = {}

    users.forEach(user => {
        user.purchases.forEach(m => {
            ageSums[m.title] = (ageSums[m.title] || 0) + user.age
            ageCounts[m.title] = (ageCounts[m.title] || 0) + 1
        })
    })

    const movieAvgAgeNorm = Object.fromEntries(
        movies.map(movie => {
            const avg = ageCounts[movie.title] ?
                ageSums[movie.title] / ageCounts[movie.title] :
                midAge

            return [movie.title, normalize(avg, minAge, maxAge)]
        })
    )

    return {
        movies,
        users,
        certificatesIndex,
        genresIndex,
        movieAvgAgeNorm,
        primaryGenre,
        minAge,
        maxAge,
        minRating,
        maxRating,
        numGenres: genres.length,
        numCertificates: certificates.length,
        // rating + age + genres + certificates
        dimentions: 2 + genres.length + certificates.length
    }
}

const oneHotWeighted = (index, length, weight) =>
    tf.oneHot(index, length).cast('float32').mul(weight)

function encodeMovie(movie, context) {
    // rating may be "" or null for some movies — default to midpoint
    const ratingVal = parseFloat(movie.rating) || ((context.minRating + context.maxRating) / 2)
    const rating = tf.tensor1d([
        normalize(ratingVal, context.minRating, context.maxRating) * WEIGHTS.rating
    ])

    const age = tf.tensor1d([
        (context.movieAvgAgeNorm?.[movie.title] ?? 0.5) * WEIGHTS.age
    ])

    // If genre/certificate not in index (purchase outside training set), default to index 0
    const genreIdx = context.genresIndex[context.primaryGenre(movie)] ?? 0
    const certIdx  = context.certificatesIndex[movie.certificate || 'Unknown'] ?? 0

    const genre       = oneHotWeighted(genreIdx, context.numGenres,        WEIGHTS.genre)
    const certificate = oneHotWeighted(certIdx,  context.numCertificates,  WEIGHTS.certificate)

    return tf.concat1d([rating, age, genre, certificate])
}

function encodeUser(user, context) {
    if (user.purchases.length) {
        return tf.stack(
            user.purchases.map(
                movie => encodeMovie(movie, context)
            )
        )
            .mean(0)
            .reshape([1, context.dimentions])
    }

    return tf.concat1d([
        tf.zeros([1]), // rating ignorado
        tf.tensor1d([normalize(user.age, context.minAge, context.maxAge) * WEIGHTS.age]),
        tf.zeros([context.numGenres]),       // genre ignorado
        tf.zeros([context.numCertificates]), // certificate ignorado
    ]).reshape([1, context.dimentions])
}

function createTrainingData(context) {
    const inputs = []
    const labels = []
    context.users
        .filter(u => u.purchases.length)
        .forEach(user => {
            const userVector = encodeUser(user, context).dataSync()
            context.movies.forEach(movie => {
                const movieVector = encodeMovie(movie, context).dataSync()

                const label = user.purchases.some(
                    watched => watched.title === movie.title ? 1 : 0
                )
                inputs.push([...userVector, ...movieVector])
                labels.push(label ? 1 : 0)
            })
        })

    const numPositives = labels.filter(l => l === 1).length
    const numNegatives = labels.filter(l => l === 0).length
    // Weight positives proportionally to correct class imbalance
    const positiveWeight = numNegatives / (numPositives || 1)

    return {
        xs: tf.tensor2d(inputs),
        ys: tf.tensor2d(labels, [labels.length, 1]),
        inputDimention: context.dimentions * 2,
        classWeight: { 0: 1, 1: positiveWeight }
    }
}

// ====================================================================
// 🧠 Configuração e treinamento da rede neural
// ====================================================================
async function configureNeuralNetAndTrain(trainData) {

    const model = tf.sequential()
    model.add(
        tf.layers.dense({
            inputShape: [trainData.inputDimention],
            units: 128,
            activation: 'relu'
        })
    )
    model.add(
        tf.layers.dense({
            units: 64,
            activation: 'relu'
        })
    )
    model.add(
        tf.layers.dense({
            units: 32,
            activation: 'relu'
        })
    )
    model.add(
        tf.layers.dense({ units: 1, activation: 'sigmoid' })
    )

    model.compile({
        optimizer: tf.train.adam(0.001),
        loss: 'binaryCrossentropy',
        metrics: ['accuracy']
    })

    await model.fit(trainData.xs, trainData.ys, {
        epochs: 100,
        batchSize: 32,
        shuffle: true,
        classWeight: trainData.classWeight,
        callbacks: {
            onEpochEnd: (epoch, logs) => {
                postMessage({
                    type: workerEvents.trainingLog,
                    epoch: epoch,
                    loss: logs.loss,
                    accuracy: logs.acc
                });
            }
        }
    })

    return model
}

async function fetchAllMoviesFromDB() {
    const TRAINING_LIMIT = 1000
    const response = await fetch(`http://localhost:3001/movies?limit=${TRAINING_LIMIT}&offset=0`)
    const { data } = await response.json()

    postMessage({
        type: workerEvents.progressUpdate,
        progress: { progress: 20, label: `${data.length} filmes carregados para treinamento` }
    })

    return data ?? []
}

async function saveVectorsToDB(context) {
    const metadata = {
        genresIndex: context.genresIndex,
        certificatesIndex: context.certificatesIndex,
        minRating: context.minRating,
        maxRating: context.maxRating,
        minAge: context.minAge,
        maxAge: context.maxAge,
        numGenres: context.numGenres,
        numCertificates: context.numCertificates,
        dimentions: context.dimentions,
    }

    const movieVectors = context.movieVectors.map(({ meta, vector }) => ({
        movie_id: meta.id,
        encoding: Array.from(vector),
    }))

    await fetch('http://localhost:3001/vectors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metadata, movieVectors }),
    })
}

async function trainModel({ users }) {
    console.log('Training model with users:', users);
    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 1, label: 'Iniciando carregamento...' } });

    const movies = await fetchAllMoviesFromDB()
    console.log(`Loaded ${movies.length} movies from DB for training`)

    const context = makeContext(movies, users)
    context.movieVectors = movies.map(movie => {
        return {
            title: movie.title,
            meta: { ...movie },
            vector: encodeMovie(movie, context).dataSync()
        }
    })

    _globalCtx = context

    const trainData = createTrainingData(context)
    _model = await configureNeuralNetAndTrain(trainData)

    postMessage({ type: workerEvents.progressUpdate, progress: { progress: 100 } });

    await saveVectorsToDB(context)

    postMessage({ type: workerEvents.trainingComplete });
}

async function ensureVectorsLoaded() {
    if (_globalCtx.movieVectors?.length) return true

    try {
        const [vectorsRes, movies] = await Promise.all([
            fetch('http://localhost:3001/vectors'),
            fetchAllMoviesFromDB(),
        ])

        if (!vectorsRes.ok) return false

        const { metadata, vectors } = await vectorsRes.json()
        const movieMap = Object.fromEntries(movies.map(m => [m.id, m]))
        const primaryGenre = (movie) => (movie.genre || 'Unknown').split(',')[0].trim()

        _globalCtx = {
            ...metadata,
            primaryGenre,
            movieAvgAgeNorm: {},
            movieVectors: vectors.map(({ movie_id, encoding }) => {
                const meta = movieMap[movie_id] ?? { id: movie_id }
                return {
                    title: meta.title ?? String(movie_id),
                    meta,
                    vector: new Float32Array(encoding),
                }
            })
        }
        return true
    } catch {
        return false
    }
}

async function loadVectors() {
    const found = await ensureVectorsLoaded()
    postMessage({ type: workerEvents.vectorsLoaded, found })
}

async function recommend({ user }) {
    // 1️⃣ Load vectors from DB if not already in memory
    if (!_globalCtx.movieVectors?.length) {
        const loaded = await ensureVectorsLoaded()
        if (!loaded) return
    }

    const context = _globalCtx

    // 2️⃣ Encode the user into a feature vector based on watch history
    const userVector = encodeUser(user, context).dataSync()

    let scores

    if (_model) {
        // 3a️⃣ Neural net: concatenate (user, movie) pairs and predict
        const inputs = context.movieVectors.map(({ vector }) => [...userVector, ...vector])
        scores = _model.predict(tf.tensor2d(inputs)).dataSync()
    } else {
        // 3b️⃣ Cosine similarity fallback (no model loaded)
        const uTensor = tf.tensor1d(userVector)
        const mMatrix = tf.tensor2d(context.movieVectors.map(({ vector }) => Array.from(vector)))
        const dots = mMatrix.matMul(uTensor.reshape([-1, 1])).squeeze()
        const uNorm = uTensor.norm()
        const mNorms = mMatrix.norm('euclidean', 1)
        scores = dots.div(mNorms.mul(uNorm).add(1e-8)).dataSync()
    }

    // 4️⃣ Sort movies by score descending and send to main thread
    const recommendations = context.movieVectors
        .map((item, index) => ({ ...item.meta, title: item.title, score: scores[index] }))
        .sort((a, b) => b.score - a.score)

    postMessage({ type: workerEvents.recommend, user, recommendations })
}

const handlers = {
    [workerEvents.trainModel]: trainModel,
    [workerEvents.recommend]: recommend,
    [workerEvents.loadVectors]: loadVectors,
};

self.onmessage = e => {
    const { action, ...data } = e.data;
    if (handlers[action]) handlers[action](data);
};
