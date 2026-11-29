// Servidor de stickers con sonido (la página está en Vercel, carpeta web/).
// El sticker lo hace el NAVEGADOR de cada persona (ffmpeg.wasm); el bot solo lo recibe ya hecho
// y lo manda al canal. Así el poco CPU del servidor no es un problema.
import http from 'http'
import fs from 'fs'
import fsp from 'fs/promises'
import os from 'os'
import path from 'path'
import { randomUUID, randomBytes, createHash } from 'crypto'
import { fileURLToPath } from 'url'
import { enviarSticker, ponerDatosSticker, PAQUETE, AUTOR } from './sticker.js'
import { cuenta } from './cache.js'

const MAX_SEGUNDOS = 20 // stickers de la página: hasta 20 s

const PUERTO = Number(process.env.PORT) || 8080
// Canal al que van los stickers. Si WhatsApp lo cierra: crea otro, pon aquí su código y la página muestra el nuevo link sola
const CANAL_INVITACION = '0029Vb9OnoLEawdpOQcQw637' // whatsapp.com/channel/<código>
// Página prioritaria (la sirve el bot en /vip/<VIP_CLAVE>): sus stickers pasan antes que todos
// y se mandan al privado de este número, no al canal. Sin la variable VIP_CLAVE queda apagada.
const VIP_CLAVE = String(process.env.VIP_CLAVE || '').trim()
const VIP_JID = '17793038227@s.whatsapp.net' // +1 (779) 303-8227
const MAX_STICKER = 1536 * 1024 // el navegador lo deja en máx. 1 MB; margen por si acaso
const MAX_AUDIO = 400 * 1024
const RECEPCIONES_A_LA_VEZ = 20 // más conexiones juntas gastan demasiada memoria; las demás reintentan
// Pausa: true = no se aceptan stickers nuevos (la página también muestra el aviso de pausa)
const PAUSADO = false
const A_LA_VEZ = 5 // stickers subiéndose al mismo tiempo (en cuanto uno termina, entra el siguiente)
const LIBERAR_MS = 20000 // si uno tarda más de 20 s, se le deja terminar pero ya no ocupa lugar
const MAX_EN_VUELO = 10 // tope total contando los que se quedaron lentos
const CARPETA_FILA = path.join(os.tmpdir(), 'fila-stickers') // la fila vive en disco, no en memoria
fs.mkdirSync(CARPETA_FILA, { recursive: true })

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

// Archivos de ffmpeg.wasm servidos desde nuestro propio dominio (el worker debe ser del mismo origen)
const FFMPEG = {
  ffmpeg: path.join(RAIZ, 'node_modules', '@ffmpeg', 'ffmpeg', 'dist', 'esm'),
  util: path.join(RAIZ, 'node_modules', '@ffmpeg', 'util', 'dist', 'esm'),
  core: path.join(RAIZ, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm')
}
const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm' }

let sock = null
let grupo = null // canal de destino: { id, nombre }
const trabajos = new Map() // id → { estado, mensaje, creado, huella, cliente }
const porHuella = new Map() // huella del sticker → id (para no mandar el mismo sticker dos veces)
const porCliente = new Map() // teléfono que lo mandó → id (solo 1 sticker en la fila por persona)
const fila = []
const filaVip = [] // prioritarios: siempre salen primero
let ocupados = 0 // lugares ocupados (máx. A_LA_VEZ)
let enVuelo = 0 // envíos en curso, incluidos los lentos
let recibiendo = 0 // subidas en curso

// ---------- Conexión con el bot ----------
export function actualizarConexion(nuevoSock) {
  sock = nuevoSock
  // Los canales no avisan si rechazan un mensaje: se escucha aquí. Con error 429 (demasiado rápido) se reintenta más despacio.
  nuevoSock.ws?.on?.('CB:ack,class:message', (nodo) => alRecibirAck(nodo?.attrs || {}))
}

// ---------- Cola de publicación en el canal ----------
// (Reinicio de prueba 29 nov: sin cambios de comportamiento.)
// UN sticker cada 2 segundos, sin parar y en orden estricto (el primero que llega es el primero que sale).
// Cada sticker se queda al frente de la fila hasta que WhatsApp lo ACEPTA: si lo rechaza (error 429) o falla la conexión,
// se reintenta ese mismo en el siguiente turno de 2 s, y no sale ninguno detrás hasta que ese salga. Ninguno se salta.
const INTERVALO_MS = 2000 // pausa entre un envío y el siguiente
const ESPERA_ACK_MS = 10000 // si WhatsApp no contesta en 10 s, se da por aceptado
const REINTENTAR_HASTA_MS = 10 * 60 * 1000 // si en 10 min no sale (bot caído), se avisa de error en vez de trabar la fila
const MAX_ERRORES_RAROS = 6 // errores que NO son 429 (ni de conexión): tras 6 se descarta ese sticker para no trabar la fila
let publicados = 0 // mensajes aceptados por WhatsApp desde el último aviso
let rechazados = 0 // intentos rechazados (429) desde el último aviso
const colaCanal = [] // en orden de llegada; el que está en [0] es el que se está intentando
const esperandoAck = new Map() // id del mensaje enviado → función que recibe 'ok' | 'rechazado' | 'raro'
let publicando = false
let ultimoEnvio = 0
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const nuevoId = () => '3EB0' + randomBytes(14).toString('hex').toUpperCase()

// Devuelve una promesa que se cumple cuando WhatsApp acepta el mensaje
function publicarEnCanal(jid, mensaje, id = nuevoId()) {
  return new Promise((resolve, reject) => {
    colaCanal.push({ jid, mensaje, id, desde: Date.now(), intentos: 0, raros: 0, enviado: resolve, fallo: reject })
    bombearCanal()
  })
}

// Manda UN intento y espera lo que conteste WhatsApp: 'ok', 'rechazado' (429), 'raro' (otro error) o 'conexion' (no salió)
function intentarEnvio(item) {
  return new Promise((resolve) => {
    const reloj = setTimeout(() => {
      esperandoAck.delete(item.id)
      resolve('ok') // WhatsApp no avisó nada: se da por aceptado
    }, ESPERA_ACK_MS)
    esperandoAck.set(item.id, (r) => {
      clearTimeout(reloj)
      resolve(r)
    })
    ;(async () => {
      try {
        if (!sock?.user) throw new Error('sin conexión')
        await sock.relayMessage(item.jid, item.mensaje, { messageId: item.id })
      } catch (e) {
        clearTimeout(reloj)
        esperandoAck.delete(item.id)
        resolve('conexion')
      }
    })()
  })
}

async function bombearCanal() {
  if (publicando) return
  publicando = true
  try {
    while (colaCanal.length) {
      const item = colaCanal[0]
      const falta = ultimoEnvio + INTERVALO_MS - Date.now()
      if (falta > 0) await dormir(falta)
      ultimoEnvio = Date.now()
      if (item.intentos) item.id = nuevoId() // cada reintento es un mensaje nuevo para WhatsApp
      item.intentos++
      const r = await intentarEnvio(item)
      if (r === 'ok') {
        colaCanal.shift()
        publicados++
        item.enviado?.()
        continue
      }
      if (r === 'rechazado') rechazados++
      if (r === 'raro' && ++item.raros >= MAX_ERRORES_RAROS) {
        colaCanal.shift()
        console.log(`[canal] un sticker se descartó tras ${item.raros} errores que no son 429`)
        item.fallo?.(new Error('WhatsApp rechazó el sticker'))
        continue
      }
      if (Date.now() - item.desde > REINTENTAR_HASTA_MS) {
        colaCanal.shift()
        console.log(`[canal] un sticker lleva ${Math.round((Date.now() - item.desde) / 60000)} min sin poder salir: se avisa de error (${item.intentos} intentos)`)
        item.fallo?.(new Error('No se pudo publicar a tiempo'))
        continue
      }
      if (r === 'conexion') await dormir(2000) // el bot se está reconectando: espera un poco más antes de volver a intentar
    }
  } finally {
    publicando = false
  }
}

// WhatsApp avisa si aceptó o rechazó un mensaje (un canal no lo dice al enviar)
function alRecibirAck(a) {
  const avisar = esperandoAck.get(a.id)
  if (!avisar) {
    if (a.error) console.log(`[ack] WhatsApp RECHAZÓ un mensaje que ya no se esperaba: error ${a.error}`)
    return
  }
  esperandoAck.delete(a.id)
  if (!a.error) return avisar('ok')
  if (String(a.error) !== '429') console.log(`[ack] WhatsApp RECHAZÓ un mensaje: error ${a.error}`)
  avisar(String(a.error) === '429' ? 'rechazado' : 'raro')
}
// Resumen cada 30 s (solo si hubo movimiento) para ver cuántos acepta y cuántos rechaza WhatsApp
setInterval(() => {
  if (publicados || rechazados) console.log(`[canal] últimos 30 s: ${publicados} publicados, ${rechazados} intentos rechazados por WhatsApp (se reintentan), en cola ${colaCanal.length}`)
  publicados = 0
  rechazados = 0
}, 30 * 1000).unref()

// Lee el canal con su enlace. El bot tiene que ser dueño o administrador del canal para poder publicar.
export async function prepararCanal(s) {
  try {
    const info = await s.newsletterMetadata('invite', CANAL_INVITACION)
    if (!info?.id) throw new Error('no encontré el canal')
    grupo = { id: info.id, nombre: info.thread_metadata?.name?.text || 'el canal' }
    const rol = info.viewer_metadata?.role || '?'
    console.log(`[web] canal de stickers listo: ${grupo.nombre} (${grupo.id}), el bot es: ${rol}`)
    if (!/owner|admin/i.test(rol)) console.log('[web] ⚠️ el bot NO es administrador del canal: no va a poder publicar ahí')
  } catch (e) {
    console.log('[web] no se pudo preparar el canal de stickers:', e?.message || e, '— reintento en 1 min')
    setTimeout(() => sock === s && !grupo && prepararCanal(s), 60 * 1000)
  }
}

// ---------- Contador de stickers publicados hoy (se muestra en la página) ----------
const ARCHIVO_CONTADOR = path.join(process.env.SESION_DIR || path.join(RAIZ, 'sesion_bot'), 'contador.json')
const diaMx = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
let contador = { dia: diaMx(), n: 0 }
try {
  contador = JSON.parse(fs.readFileSync(ARCHIVO_CONTADOR, 'utf8'))
} catch (e) {}
let guardandoContador = null
function contarSticker() {
  const dia = diaMx()
  if (contador.dia !== dia) contador = { dia, n: 0 }
  contador.n++
  if (!guardandoContador) {
    guardandoContador = setTimeout(() => {
      guardandoContador = null
      fsp.writeFile(ARCHIVO_CONTADOR, JSON.stringify(contador)).catch(() => {})
    }, 10000)
  }
}
const stickersHoy = () => (contador.dia === diaMx() ? contador.n : 0)

// ---------- Fila de envíos (3 a la vez, con pausa) ----------
async function enviar(trabajo) {
  const t = trabajos.get(trabajo.id)
  const inicio = Date.now()
  try {
    // Si el bot se desconectó un momento, espera hasta 2 minutos a que vuelva
    const listo = () => sock?.user && (trabajo.vip || grupo)
    for (let i = 0; i < 24 && !listo(); i++) await new Promise((r) => setTimeout(r, 5000))
    if (!listo()) throw new Error('bot desconectado')
    t.estado = 'enviando'
    const datos = await fsp.readFile(trabajo.ruta)
    const sticker = ponerDatosSticker(datos.subarray(0, trabajo.tamSticker), PAQUETE, AUTOR)
    const audio = datos.length > trabajo.tamSticker ? datos.subarray(trabajo.tamSticker) : null
    await enviarSticker(sock, trabajo.vip ? VIP_JID : grupo.id, { sticker, audio, segundos: trabajo.segundos, maximo: MAX_SEGUNDOS, relay: trabajo.vip ? null : (jid, m, o) => publicarEnCanal(jid, m, o.messageId) })
    t.estado = 'listo'
    contarSticker()
    t.mensaje = `Tu sticker ya fue mandado a ${grupo.nombre}, ya puedes ir a fijarte`
    console.log(`[web] sticker ${trabajo.vip ? 'PRIORITARIO ' : ''}enviado en ${((Date.now() - inicio) / 1000).toFixed(1)}s (${(sticker.length / 1024).toFixed(0)} KB${audio ? '' : ', sin audio'}), quedan ${fila.length}${filaVip.length ? ` (+${filaVip.length} prioritarios)` : ''}`)
  } catch (e) {
    t.estado = 'error'
    t.mensaje = 'No se pudo mandar el sticker al canal, intenta de nuevo'
    console.log('[web] error al enviar:', e?.message || e)
  } finally {
    fsp.rm(trabajo.ruta, { force: true }).catch(() => {})
    if (t.cliente && porCliente.get(t.cliente) === trabajo.id) porCliente.delete(t.cliente)
    if (t.estado === 'error' && porHuella.get(t.huella) === trabajo.id) porHuella.delete(t.huella) // si falló, se puede reintentar
  }
}

// Fila continua: hasta 5 a la vez; en cuanto uno termina entra el siguiente (no se espera al más lento).
// Si uno se atora más de 20 s, sigue en segundo plano (no se cancela, para no publicarlo doble)
// pero deja libre su lugar para que la fila avance.
function siguiente() {
  while (ocupados < A_LA_VEZ && enVuelo < MAX_EN_VUELO && (filaVip.length || fila.length)) {
    const trabajo = filaVip.length ? filaVip.shift() : fila.shift()
    ocupados++
    enVuelo++
    let libre = false
    const liberar = () => {
      if (libre) return
      libre = true
      ocupados--
      siguiente()
    }
    const reloj = setTimeout(() => {
      console.log('[web] un sticker lleva más de 20 s subiéndose: se deja terminar y entra el siguiente')
      liberar()
    }, LIBERAR_MS)
    enviar(trabajo)
      .catch(() => {})
      .finally(() => {
        clearTimeout(reloj)
        enVuelo--
        liberar()
        siguiente()
      })
  }
}

// Borra estados viejos para no llenar la memoria
setInterval(() => {
  const limite = Date.now() - 15 * 60 * 1000
  for (const [id, t] of trabajos) {
    if (t.creado < limite && (t.estado === 'listo' || t.estado === 'error')) {
      trabajos.delete(id)
      if (porHuella.get(t.huella) === id) porHuella.delete(t.huella)
    }
  }
}, 60 * 1000).unref()

// ---------- HTTP ----------
// La página también vive en Vercel (otro dominio): se permite que llame al bot desde ahí
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Cliente, X-Tam-Sticker, X-Segundos, X-Vip',
  'Access-Control-Max-Age': '86400'
}

function responder(res, codigo, datos) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(datos))
}

// Guarda el cuerpo directo en un archivo mientras llega (casi no usa memoria)
function guardarCuerpo(req, ruta, maximo) {
  return new Promise((resolve, reject) => {
    const salida = fs.createWriteStream(ruta)
    const hash = createHash('sha256')
    let total = 0
    let fallo = null
    const terminar = (e) => {
      if (fallo) return
      fallo = e
      req.unpipe(salida)
      salida.destroy()
      req.resume()
      reject(e)
    }
    req.on('data', (p) => {
      total += p.length
      hash.update(p)
      if (total > maximo) terminar(new Error('muy grande'))
    })
    req.on('error', terminar)
    req.on('aborted', () => terminar(new Error('cancelado')))
    salida.on('error', terminar)
    salida.on('finish', () => !fallo && resolve({ total, huella: hash.digest('hex') }))
    req.pipe(salida)
  })
}

// Lee unos pocos bytes del archivo para comprobar que de verdad es un sticker (y su audio)
async function revisar(ruta, tamSticker, total) {
  const f = await fsp.open(ruta, 'r')
  try {
    const cabecera = Buffer.alloc(12)
    await f.read(cabecera, 0, 12, 0)
    if (cabecera.toString('ascii', 0, 4) !== 'RIFF' || cabecera.toString('ascii', 8, 12) !== 'WEBP') return 'Sticker no válido'
    if (total > tamSticker) {
      const ogg = Buffer.alloc(4)
      await f.read(ogg, 0, 4, tamSticker)
      if (ogg.toString('ascii') !== 'OggS') return 'Audio no válido'
    }
    return null
  } finally {
    await f.close()
  }
}

// Recibe el sticker ya hecho por el navegador: cuerpo = [webp][ogg], con el tamaño del webp en una cabecera.
// Se guarda en disco mientras espera su turno (en memoria, cientos juntos tumbarían el bot).
async function recibirSticker(req, res, vip = false) {
  const tamSticker = Number(req.headers['x-tam-sticker'])
  const segundos = Math.min(MAX_SEGUNDOS, Number(req.headers['x-segundos']) || MAX_SEGUNDOS)
  if (!Number.isInteger(tamSticker) || tamSticker <= 0 || tamSticker > MAX_STICKER) {
    req.resume()
    return responder(res, 400, { error: 'Sticker no válido' })
  }
  // Solo 1 sticker en la fila por persona: hasta que se mande el suyo no puede meter otro
  const cliente = String(req.headers['x-cliente'] || '').slice(0, 64) || null
  const pendiente = cliente && trabajos.get(porCliente.get(cliente))
  if (pendiente && (pendiente.estado === 'en_fila' || pendiente.estado === 'enviando')) {
    req.resume()
    return responder(res, 429, { error: 'Ya tienes un sticker en la fila. Espera a que se mande para hacer otro', id: porCliente.get(cliente) })
  }
  if (recibiendo >= RECEPCIONES_A_LA_VEZ) {
    req.resume()
    res.setHeader('Retry-After', '3')
    return responder(res, 503, { error: 'ocupado', reintentar: true })
  }
  const id = randomUUID()
  const ruta = path.join(CARPETA_FILA, `${id}.bin`)
  let total, huella
  recibiendo++
  try {
    ;({ total, huella } = await guardarCuerpo(req, ruta, MAX_STICKER + MAX_AUDIO))
  } catch (e) {
    fsp.rm(ruta, { force: true }).catch(() => {})
    return responder(res, 413, { error: 'El sticker pesa demasiado' })
  } finally {
    recibiendo--
  }
  const problema = total < tamSticker ? 'Sticker no válido' : await revisar(ruta, tamSticker, total).catch(() => 'Sticker no válido')
  if (problema) {
    fsp.rm(ruta, { force: true }).catch(() => {})
    return responder(res, 400, { error: problema })
  }

  // El mismo sticker exacto ya está en la fila (o se acaba de mandar): no se manda otra vez
  const igual = porHuella.get(huella)
  if (igual && trabajos.has(igual)) {
    fsp.rm(ruta, { force: true }).catch(() => {})
    console.log('[web] sticker repetido, no se vuelve a mandar')
    return responder(res, 202, { id: igual })
  }

  trabajos.set(id, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente })
  porHuella.set(huella, id)
  if (cliente) porCliente.set(cliente, id)
  ;(vip ? filaVip : fila).push({ id, ruta, tamSticker, segundos, vip })
  console.log(`[web] sticker ${vip ? 'PRIORITARIO ' : ''}recibido (${(tamSticker / 1024).toFixed(0)} KB, audio ${((total - tamSticker) / 1024).toFixed(0)} KB), en fila: ${fila.length}${filaVip.length ? ` (+${filaVip.length} prioritarios)` : ''}`)
  responder(res, 202, { id })
  siguiente()
}

function estado(url, res) {
  const id = url.searchParams.get('id')
  const t = trabajos.get(id)
  if (!t) return responder(res, 404, { error: 'No encontré ese sticker' })
  const iVip = filaVip.findIndex((x) => x.id === id)
  const iNormal = fila.findIndex((x) => x.id === id)
  const antes = iVip >= 0 ? iVip : iNormal >= 0 ? filaVip.length + iNormal : -1
  responder(res, 200, { estado: t.estado, mensaje: t.mensaje, antes: antes >= 0 ? antes : 0 })
}

function servirFfmpeg(pathname, res) {
  const [, , paquete, archivo] = pathname.split('/') // /ffmpeg/<paquete>/<archivo>
  const carpeta = FFMPEG[paquete]
  if (!carpeta || !/^[\w.-]+$/.test(archivo || '')) return responder(res, 404, { error: 'No existe' })
  const ruta = path.join(carpeta, archivo)
  fs.stat(ruta, (err, info) => {
    if (err || !info.isFile()) return responder(res, 404, { error: 'No existe' })
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(ruta)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'public, max-age=31536000, immutable' // se descarga una sola vez
    })
    fs.createReadStream(ruta).pipe(res)
  })
}

const ESTATICOS = {
  '/sw.js': 'text/javascript; charset=utf-8',
  '/manifest.webmanifest': 'application/manifest+json',
  '/icon-192.png': 'image/png',
  '/icon-512.png': 'image/png'
}
function servirArchivo(res, nombre, tipo, cache) {
  fs.readFile(path.join(RAIZ, 'web', nombre), (err, datos) => {
    if (err) return responder(res, 404, { error: 'No existe' })
    res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': cache })
    res.end(datos)
  })
}

export function iniciarWeb() {
  const servidor = http.createServer((req, res) => {
    cuenta.http++
    const url = new URL(req.url, 'http://localhost')
    for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v)
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      return res.end()
    }
    if (req.method === 'GET' && url.pathname.startsWith('/ffmpeg/')) return servirFfmpeg(url.pathname, res)
    // Página prioritaria: solo con la clave secreta en la dirección
    if (req.method === 'GET' && VIP_CLAVE && url.pathname === `/vip/${VIP_CLAVE}`) return servirArchivo(res, 'index.html', 'text/html; charset=utf-8', 'no-store')
    // Archivos que usa esa página (app instalable e íconos)
    if (req.method === 'GET' && ESTATICOS[url.pathname]) return servirArchivo(res, url.pathname.slice(1), ESTATICOS[url.pathname], 'public, max-age=3600')
    if (req.method === 'GET' && url.pathname === '/api/info') {
      const suyo = porCliente.get(url.searchParams.get('cliente'))
      const t = suyo && trabajos.get(suyo)
      const pendiente = t && (t.estado === 'en_fila' || t.estado === 'enviando') ? suyo : null
      return responder(res, 200, { conectado: !PAUSADO && !!(sock?.user && grupo), grupo: grupo?.nombre || null, maxSegundos: MAX_SEGUNDOS, enFila: fila.length + filaVip.length + enVuelo, enFilaVip: filaVip.length, pendiente, canal: `https://whatsapp.com/channel/${CANAL_INVITACION}`, hoy: stickersHoy() })
    }
    if (req.method === 'POST' && url.pathname === '/api/vip/sticker') {
      if (!VIP_CLAVE || req.headers['x-vip'] !== VIP_CLAVE) {
        req.resume()
        return responder(res, 403, { error: 'No autorizado' })
      }
      if (PAUSADO) {
        req.resume()
        return responder(res, 423, { error: 'La página está en pausa, vuelve más tarde' })
      }
      return recibirSticker(req, res, true).catch(() => responder(res, 500, { error: 'Error al recibir el sticker' }))
    }
    if (req.method === 'POST' && url.pathname === '/api/sticker' && PAUSADO) {
      req.resume()
      return responder(res, 423, { error: 'La página está en pausa, vuelve más tarde' })
    }
    if (req.method === 'POST' && url.pathname === '/api/sticker') return recibirSticker(req, res).catch(() => responder(res, 500, { error: 'Error al recibir el sticker' }))
    if (req.method === 'GET' && url.pathname === '/api/estado') return estado(url, res)
    responder(res, 404, { error: 'No existe' })
  })
  servidor.requestTimeout = 2 * 60 * 1000
  servidor.listen(PUERTO, () => console.log(`[web] página de stickers en el puerto ${PUERTO}${VIP_CLAVE ? ' (página prioritaria activa)' : ''}`))
  servidor.on('error', (e) => console.log('[web] no se pudo abrir la página:', e?.message || e))
}
