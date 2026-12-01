// Revisión de contenido para adultos con NudeNet (servicio propio, ver carpeta nudenet/).
// La página saca 1 cuadro por segundo del video y los manda aquí; cada cuadro se revisa en NudeNet.
// Si un solo cuadro llega al umbral, el video se rechaza.

const URL_NUDENET = String(process.env.NUDENET_URL || '').trim().replace(/\/+$/, '')
const TOKEN = String(process.env.NUDENET_TOKEN || '').trim()
export const UMBRAL = Number(process.env.NUDENET_UMBRAL) || 0.3 // 30 %
const A_LA_VEZ = 4 // cuadros que se mandan juntos a NudeNet
const ESPERA_MS = 15000 // máximo por cuadro

export const nsfwConfigurado = () => !!URL_NUDENET

async function puntuar(cuadro) {
  const r = await fetch(`${URL_NUDENET}/nudity`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
    body: cuadro,
    signal: AbortSignal.timeout(ESPERA_MS)
  })
  if (!r.ok) throw new Error(`NudeNet respondió ${r.status}`)
  const d = await r.json()
  const p = Number(d?.nudity)
  if (!Number.isFinite(p)) throw new Error('NudeNet respondió algo que no se entiende')
  return p
}

// Revisa los cuadros (Buffers JPEG). Se detiene en cuanto uno llega al umbral.
// Devuelve { prohibido, maximo, revisados }. Si NudeNet falla, lanza el error (quien llama decide).
export async function revisarCuadros(cuadros) {
  if (!URL_NUDENET) throw new Error('NUDENET_URL no está configurada')
  let maximo = 0
  let revisados = 0
  let siguiente = 0
  let prohibido = false
  let fallo = null
  const trabajador = async () => {
    while (!prohibido && !fallo && siguiente < cuadros.length) {
      const i = siguiente++
      try {
        const p = await puntuar(cuadros[i])
        revisados++
        if (p > maximo) maximo = p
        if (p >= UMBRAL) prohibido = true
      } catch (e) {
        fallo = e
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, cuadros.length) }, trabajador))
  if (prohibido) return { prohibido: true, maximo, revisados } // con uno malo basta, aunque otro cuadro haya fallado
  if (fallo) throw fallo
  return { prohibido: false, maximo, revisados }
}
