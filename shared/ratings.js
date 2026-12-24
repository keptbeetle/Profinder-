export const metrics = [
  { id: 'teaching', label: 'Teaching clarity', prompt: 'Concepts kitne achhe se samjhate hain?', low: 'Confusing', high: 'Bilkul clear' },
  { id: 'proxy', label: 'Proxy easiness', prompt: 'Proxy lagana kitna aasaan hai?', low: 'Impossible', high: 'Bahut easy' },
  { id: 'phones', label: 'Phone in class', prompt: 'Class mein phone use karne dete hain?', low: 'Bilkul nahi', high: 'Full freedom' },
  { id: 'grading', label: 'Grading', prompt: 'Marks dene mein kitne generous hain?', low: 'Strict', high: 'Dil khol ke' },
  { id: 'mentorship', label: 'DFP/PR project mentorship', prompt: 'Project mein kitni guidance milti hai?', low: 'Bahut kam', high: 'Full support' },
  { id: 'pyqs', label: 'PYQ repeats', prompt: 'Exam mein purane questions kitne repeat hote hain?', low: 'Kabhi nahi', high: 'Har baar' },
  { id: 'labs', label: 'Lab grading', prompt: 'Lab mein marks milna kitna easy hai?', low: 'Tough', high: 'Bahut easy' },
]
export const isRating = value => Number.isInteger(value) && value >= 1 && value <= 5
export function reviewAverage(review) {
  const ratings = metrics.map(({id}) => review[id]).filter(isRating)
  return ratings.length ? ratings.reduce((a,b) => a+b, 0) / ratings.length : null
}
