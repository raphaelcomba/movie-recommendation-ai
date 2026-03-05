const API_URL = 'http://localhost:3001';

export class MovieService {
    async getMovies({ limit = 20, offset = 0 } = {}) {
        const response = await fetch(`${API_URL}/movies?limit=${limit}&offset=${offset}`);
        const { data } = await response.json();
        return data;
    }

    async getMovieById(id) {
        const response = await fetch(`${API_URL}/movies/${id}`);
        if (!response.ok) return null;
        return await response.json();
    }
}
