export const metrics = [
  { id: 'teaching', label: 'Teaching clarity', prompt: 'How clearly does this professor explain concepts?', low: 'Confusing', high: 'Very clear' },
  { id: 'proxy', label: 'Proxy attendance', prompt: 'How easy is it to get proxy attendance?', low: 'Impossible', high: 'Very easy' },
  { id: 'phones', label: 'Phone in class', prompt: 'How freely can you use a phone in class?', low: 'Never', high: 'Full freedom' },
  { id: 'grading', label: 'Grading', prompt: 'How generous is the grading?', low: 'Strict', high: 'Generous' },
  { id: 'mentorship', label: 'DFP/PR project mentorship', prompt: 'How much guidance do you get on your project?', low: 'Very little', high: 'Full support' },
  { id: 'pyqs', label: 'PYQ repeats', prompt: 'How often do questions from past exams come up again?', low: 'Never', high: 'Every exam' },
  { id: 'labs', label: 'Lab grading', prompt: 'How easy is it to score well in labs?', low: 'Tough', high: 'Very easy' },
]
export const isRating = value => Number.isInteger(value) && value >= 1 && value <= 5
export function reviewAverage(review) {
  const ratings = metrics.map(({id}) => review[id]).filter(isRating)
  return ratings.length ? ratings.reduce((a,b) => a+b, 0) / ratings.length : null
}
