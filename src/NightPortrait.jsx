import { useId, useState } from 'react'
import { Portrait } from './ui.jsx'

// Contours in a 300 × 340 viewport, with the original photos centred and cropped to fit.
const frames = {
  'nihar-ranjan-jena': 'M2 325V261L91 228 104 192 99 164Q84 168 88 119L84 83Q115 10 177 49Q216 51 206 120Q213 146 201 170L189 199 201 230 298 260V325Z',
  'anil-kumar': 'M2 327V268Q4 244 39 234L102 199 109 182 103 162Q88 155 92 125L99 123Q79 73 124 55Q136 43 159 41Q182 23 191 50Q225 49 210 122Q219 135 204 163L193 186 202 199Q288 229 298 249V327Z',
  'dip-prakash-samajdar': 'M2 339V262Q60 243 84 225L100 201 94 173Q81 178 83 137L80 100Q78 74 93 52Q106 4 156 5Q182 5 200 33Q237 42 232 103L226 167Q221 194 202 215L204 221 283 250 298 262V339Z',
  'mamta-anand': 'M19 329L24 271 63 237Q35 239 50 222L55 213Q35 186 82 156L84 135Q56 62 98 45Q152 17 192 51Q210 75 197 138L209 143Q251 154 236 201L230 206Q256 198 278 218L298 238V329Z',
  'ayan-seal': 'M2 330Q1 267 26 237L99 197 114 177 109 154Q97 154 99 117L98 87Q111 24 169 38Q218 46 207 112Q211 133 201 148L195 148 190 177 202 187 279 242Q293 274 298 318V330Z',
  'amrita-bhattacharjee': 'M2 339V269L50 240Q72 206 88 160L83 127Q62 101 80 58Q86 29 114 11Q181-21 218 31Q242 72 225 114Q238 130 224 142L231 146Q234 176 269 224L298 266V339Z',
  'atul-gupta': 'M2 327Q8 246 31 226L107 196 113 177Q95 151 95 107Q75 58 132 39Q186 26 194 62Q220 76 203 113L193 166 189 186 196 195Q294 225 298 260V327Z',
  'amit-vishwakarma': 'M2 339V264L88 222 104 202 94 168Q76 170 80 128L86 118 84 74Q83 34 129 12Q196-10 206 40Q228 58 217 119Q232 130 218 165L213 165 200 199 222 226 298 268V339Z',
  'pritee-khanna': 'M3 321Q19 235 48 227L111 206 114 181 100 153Q90 148 91 117L92 90Q99 33 150 32Q222 29 218 116Q220 145 205 153L195 177 192 207Q266 217 298 275V321Z',
}

export const featuredIds = Object.keys(frames)

// Reuse each frame for the directory artwork and the corresponding profile.
export function NightPortrait({ person }) {
  const mask = useId()
  const [failed, setFailed] = useState(false)
  const path = frames[person.id]
  if (!path || !person.image || failed) return <Portrait person={person} eager />
  return <svg className="night-portrait" viewBox="0 0 300 340" aria-hidden="true">
    <defs>
      <clipPath id={mask}><path d={path} /></clipPath>
    </defs>
    <image href={person.image} width="300" height="340" preserveAspectRatio="xMidYMid slice"
      clipPath={`url(#${mask})`} onError={() => setFailed(true)} />
    <path d={path} fill="none" stroke="#fffbea" strokeWidth="4" strokeLinejoin="round" />
  </svg>
}
