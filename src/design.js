// Comparisons stay in this tab, including across profile links and refreshes.
const designs = ['hud', 'classic', 'campus', 'midnight']

function selectedDesign() {
  const requested = new URLSearchParams(location.search).get('design')
  const key = 'profinder-design'
  try {
    if (designs.includes(requested)) sessionStorage.setItem(key, requested)
    const saved = sessionStorage.getItem(key)
    return designs.includes(saved) ? saved : 'hud'
  } catch {
    return designs.includes(requested) ? requested : 'hud'
  }
}

export const design = selectedDesign()
