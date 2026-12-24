// Keep the preview local to one tab while navigating across the directory.
function selectedDesign() {
  const requested = new URLSearchParams(location.search).get('design')
  const key = 'profinder-design'
  try {
    if (requested === 'classic') sessionStorage.removeItem(key)
    if (requested === 'campus' || requested === 'midnight') {
      sessionStorage.setItem(key, requested)
    }
    return sessionStorage.getItem(key) || 'classic'
  } catch {
    return requested || 'classic'
  }
}

export const design = selectedDesign()
