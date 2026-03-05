import { View } from './View.js';

export class MovieView extends View {
    #movieList = document.querySelector('#movieList');
    #buttons;
    #movieTemplate;
    #onWatchMovie;

    constructor() {
        super();
        this.init();
    }

    async init() {
        this.#movieTemplate = await this.loadTemplate('./src/view/templates/movie-card.html');
    }

    onUserSelected(user) {
        this.setButtonsState(user.id ? false : true);
    }

    registerWatchMovieCallback(callback) {
        this.#onWatchMovie = callback;
    }

    render(movies, disableButtons = true) {
        if (!this.#movieTemplate) return;
        const html = movies.map(movie => {
            return this.replaceTemplate(this.#movieTemplate, {
                title: movie.title,
                genre: movie.genre,
                rating: movie.rating,
                certificate: movie.certificate,
                year: movie.year,
                movie: JSON.stringify(movie)
            });
        }).join('');

        this.#movieList.innerHTML = html;
        this.attachWatchButtonListeners();
        this.setButtonsState(disableButtons);
    }

    setButtonsState(disabled) {
        if (!this.#buttons) {
            this.#buttons = document.querySelectorAll('.watch-btn');
        }
        this.#buttons.forEach(button => {
            button.disabled = disabled;
        });
    }

    attachWatchButtonListeners() {
        this.#buttons = document.querySelectorAll('.watch-btn');
        this.#buttons.forEach(button => {
            button.addEventListener('click', () => {
                const movie = JSON.parse(button.dataset.movie);
                const originalText = button.innerHTML;

                button.innerHTML = '<i class="bi bi-check-circle-fill"></i> Added';
                button.classList.remove('btn-primary');
                button.classList.add('btn-success');
                setTimeout(() => {
                    button.innerHTML = originalText;
                    button.classList.remove('btn-success');
                    button.classList.add('btn-primary');
                }, 500);

                this.#onWatchMovie(movie, button);
            });
        });
    }
}
