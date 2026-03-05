export class Movie {
  constructor({ id, title, year, certificate, duration, genre, rating, description, stars, votes }) {
    this.id = id
    this.title = title
    this.year = year
    this.certificate = certificate
    this.duration = duration
    this.genre = genre
    this.rating = rating
    this.description = description
    this.stars = stars
    this.votes = votes
  }
}
