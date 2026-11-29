// Respaldo de la sesión de WhatsApp en Hugging Face.
// En Hugging Face Spaces el disco se borra en cada reinicio: sin esto habría que vincular el número cada vez.
// La carpeta de la sesión se comprime y se guarda en un repositorio privado (dataset) de Hugging Face,
// y al arrancar se recupera. Solo se activa si existen las variables HF_TOKEN y RESPALDO_REPO.
import { execFile } from 'child_process'
import fs from 'fs'
import fsp from 'fs/promises'
import os from 'os'
import path from 'path'
import { promisify } from 'util'

const ejecutar = promisify(execFile)
const TOKEN = process.env.HF_TOKEN || ''
const REPO_NOMBRE = process.env.RESPALDO_REPO || '' // ej. usuario/erzabot-sesion
const ARCHIVO = 'sesion.tar.gz'
export const respaldoActivo = !!(TOKEN && REPO_NOMBRE)
const repo = { type: 'dataset', name: REPO_NOMBRE }

let hub = null
async function cargarHub() {
  hub ||= await import('@huggingface/hub')
  return hub
}

// Al arrancar: baja la última copia y la descomprime en la carpeta de la sesión
export async function restaurarSesion(carpeta) {
  if (!respaldoActivo) return
  try {
    const { downloadFile, createRepo, repoExists } = await cargarHub()
    if (!(await repoExists({ repo, accessToken: TOKEN }))) {
      await createRepo({ repo, accessToken: TOKEN, visibility: 'private' })
      console.log('[respaldo] creé el repositorio privado para la sesión:', REPO_NOMBRE)
      return
    }
    const blob = await downloadFile({ repo, path: ARCHIVO, accessToken: TOKEN })
    if (!blob) return console.log('[respaldo] todavía no hay copia de la sesión')
    const tmp = path.join(os.tmpdir(), ARCHIVO)
    await fsp.writeFile(tmp, Buffer.from(await blob.arrayBuffer()))
    await fsp.mkdir(carpeta, { recursive: true })
    await ejecutar('tar', ['-xzf', tmp, '-C', carpeta])
    await fsp.rm(tmp, { force: true })
    console.log('[respaldo] sesión recuperada')
  } catch (e) {
    console.log('[respaldo] no se pudo recuperar la sesión:', e?.message || e)
  }
}

// Sube una copia (solo si hubo cambios). Se llama cada pocos minutos y al apagar.
let cambios = false
let subiendo = null
export const marcarCambio = () => (cambios = true)
export async function respaldarSesion(carpeta, forzar = false) {
  if (!respaldoActivo || (!cambios && !forzar) || subiendo) return subiendo
  if (!fs.existsSync(path.join(carpeta, 'creds.json'))) return
  cambios = false
  subiendo = (async () => {
    const tmp = path.join(os.tmpdir(), `respaldo-${Date.now()}.tar.gz`)
    try {
      await ejecutar('tar', ['-czf', tmp, '-C', carpeta, '.'])
      const { uploadFile } = await cargarHub()
      const datos = await fsp.readFile(tmp)
      await uploadFile({ repo, accessToken: TOKEN, file: { path: ARCHIVO, content: new Blob([datos]) }, commitTitle: 'respaldo de la sesión' })
      console.log(`[respaldo] sesión guardada (${(datos.length / 1024).toFixed(0)} KB)`)
    } catch (e) {
      cambios = true // se reintenta en la siguiente vuelta
      console.log('[respaldo] no se pudo guardar la sesión:', e?.message || e)
    } finally {
      await fsp.rm(tmp, { force: true }).catch(() => {})
      subiendo = null
    }
  })()
  return subiendo
}

// Cada 5 minutos guarda los cambios, y al apagarse (reinicio del Space) hace una última copia
export function iniciarRespaldo(carpeta) {
  if (!respaldoActivo) return
  setInterval(() => respaldarSesion(carpeta), 5 * 60 * 1000).unref()
  let saliendo = false
  for (const senal of ['SIGTERM', 'SIGINT']) {
    process.once(senal, async () => {
      if (saliendo) return
      saliendo = true
      console.log('[respaldo] apagando: guardo la sesión…')
      await Promise.race([respaldarSesion(carpeta, true), new Promise((r) => setTimeout(r, 15000))])
      process.exit(0)
    })
  }
}
