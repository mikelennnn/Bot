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
import { generateWAMessageFromContent } from '@itsliaaa/baileys'

const MAX_SEGUNDOS = 20 // stickers de la página: hasta 20 s

const PUERTO = Number(process.env.PORT) || 8080
// Canal al que van los stickers. Si WhatsApp lo cierra: crea otro, pon aquí su código y la página muestra el nuevo link sola
const CANAL_INVITACION = '0029Vb9MyVDB4hdIr38qm61Y' // canal de los stickers: el que sale en la página. whatsapp.com/channel/<código>
// Para VACIAR la fila guardada en el próximo arranque, cambia este texto (los stickers guardados con otro valor se descartan)
const TANDA_FILA = '2026-11-30b'
const CODIGOS_CANALES = [CANAL_INVITACION] // el bot sabe manejar más de un canal, pero ahora se usa uno solo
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
// Carpeta donde se guardan los datos que deben sobrevivir a un reinicio (en Suga es el volumen /data)
const CARPETA_DATOS = process.env.SESION_DIR || path.join(RAIZ, 'sesion_bot')
try {
  fs.mkdirSync(CARPETA_DATOS, { recursive: true })
} catch (e) {}

// Archivos de ffmpeg.wasm servidos desde nuestro propio dominio (el worker debe ser del mismo origen)
const FFMPEG = {
  ffmpeg: path.join(RAIZ, 'node_modules', '@ffmpeg', 'ffmpeg', 'dist', 'esm'),
  util: path.join(RAIZ, 'node_modules', '@ffmpeg', 'util', 'dist', 'esm'),
  core: path.join(RAIZ, 'node_modules', '@ffmpeg', 'core', 'dist', 'esm')
}
const TIPOS = { '.js': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm' }

let sock = null
const canales = [] // uno por canal: { indice, invitacion, id, nombre, cola } (el id y el nombre se llenan al leer el canal)
let siguienteCanal = 0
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

// ---------- Cola de publicación en el canal (una por canal) ----------
// Cada canal manda UN sticker cada 3.75 segundos (16 por minuto), sin parar y en orden estricto (el primero que llega es el primero que sale).
// Cada sticker se queda al frente de la fila de su canal hasta que WhatsApp lo ACEPTA: si lo rechaza (error 429) o falla la conexión,
// se reintenta ese mismo en el siguiente turno, y no sale ninguno detrás hasta que ese salga. Ninguno se salta.
// Con dos canales, el bot reparte los stickers de uno en uno: primero al canal 1, luego al canal 2, luego al 1…
const INTERVALO_MS = 3750 // pausa entre un envío y el siguiente (en cada canal): 16 por minuto
const ESPERA_ACK_MS = 10000 // si WhatsApp no contesta en 10 s, se da por aceptado
const REINTENTAR_HASTA_MS = 10 * 60 * 1000 // si en 10 min no sale (bot caído), se avisa de error en vez de trabar la fila
const MAX_ERRORES_RAROS = 6 // errores que NO son 429 (ni de conexión): tras 6 se descarta ese sticker para no trabar la fila
const dormir = (ms) => new Promise((r) => setTimeout(r, ms))
const nuevoId = () => '3EB0' + randomBytes(14).toString('hex').toUpperCase()

function crearColaCanal(indice) {
  const cola = [] // en orden de llegada; el que está en [0] es el que se está intentando
  const esperandoAck = new Map() // id del mensaje enviado → función que recibe 'ok' | 'rechazado' | 'raro'
  const c = { publicados: 0, rechazados: 0, esperandoAck, largo: () => cola.length }
  let publicando = false
  let ultimoEnvio = 0
  const ARCHIVO = path.join(CARPETA_DATOS, `cola_canal_${indice + 1}.json`)

  // Los stickers de la subida directa se guardan en disco: si el bot se reinicia, no se pierden (siguen en su lugar de la fila)
  let guardando = null
  function guardar() {
    if (guardando) return
    guardando = setTimeout(() => {
      guardando = null
      const datos = cola.filter((i) => i.directo).map((i) => ({ jid: i.jid, id: i.id, trabajoId: i.trabajoId, directo: i.directo, invitacion: canales[indice]?.invitacion, tanda: TANDA_FILA }))
      fsp.writeFile(ARCHIVO + '.tmp', JSON.stringify(datos)).then(() => fsp.rename(ARCHIVO + '.tmp', ARCHIVO)).catch(() => {})
    }, 1000)
  }
  c.leerGuardados = () => {
    try {
      return JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'))
    } catch (e) {
      return []
    }
  }
  c.posicion = (trabajoId) => cola.findIndex((i) => i.trabajoId === trabajoId)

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
          if (!item.mensaje && item.directo) item.mensaje = armarMensajeDirecto(item.jid, item.directo) // se arma justo al mandar
          await sock.relayMessage(item.jid, item.mensaje, { messageId: item.id })
        } catch (e) {
          clearTimeout(reloj)
          esperandoAck.delete(item.id)
          resolve('conexion')
        }
      })()
    })
  }

  async function bombear() {
    if (publicando) return
    publicando = true
    try {
      while (cola.length) {
        const item = cola[0]
        const falta = ultimoEnvio + INTERVALO_MS - Date.now()
        if (falta > 0) await dormir(falta)
        ultimoEnvio = Date.now()
        if (item.intentos) item.id = nuevoId() // cada reintento es un mensaje nuevo para WhatsApp
        else item.primerIntento = Date.now() // el límite de tiempo cuenta desde que le toca, no desde que entró a la fila
        item.intentos++
        const r = await intentarEnvio(item)
        if (r === 'ok') {
          cola.shift()
          guardar()
          c.publicados++
          item.enviado?.()
          continue
        }
        if (r === 'rechazado') c.rechazados++
        if (r === 'raro' && ++item.raros >= MAX_ERRORES_RAROS) {
          cola.shift()
          guardar()
          console.log(`[canal ${indice + 1}] un sticker se descartó tras ${item.raros} errores que no son 429`)
          item.fallo?.(new Error('WhatsApp rechazó el sticker'))
          continue
        }
        if (Date.now() - item.primerIntento > REINTENTAR_HASTA_MS) {
          cola.shift()
          guardar()
          console.log(`[canal ${indice + 1}] un sticker lleva ${Math.round((Date.now() - item.primerIntento) / 60000)} min sin poder salir: se avisa de error (${item.intentos} intentos)`)
          item.fallo?.(new Error('No se pudo publicar a tiempo'))
          continue
        }
        if (r === 'conexion') await dormir(2000) // el bot se está reconectando: espera un poco más antes de volver a intentar
      }
    } finally {
      publicando = false
    }
  }

  // Devuelve una promesa que se cumple cuando WhatsApp acepta el mensaje.
  // `extra` es para la subida directa: { trabajoId, directo } (el mensaje se arma al mandarlo)
  c.publicar = (jid, mensaje, id = nuevoId(), extra = {}) =>
    new Promise((resolve, reject) => {
      cola.push({ jid, mensaje, id, desde: Date.now(), intentos: 0, raros: 0, primerIntento: 0, enviado: resolve, fallo: reject, ...extra })
      guardar()
      bombear()
    })

  // WhatsApp avisa si aceptó o rechazó un mensaje (un canal no lo dice al enviar)
  c.alRecibirAck = (a) => {
    const avisar = esperandoAck.get(a.id)
    if (!avisar) return
    esperandoAck.delete(a.id)
    if (!a.error) return avisar('ok')
    if (String(a.error) !== '429') console.log(`[ack] WhatsApp RECHAZÓ un mensaje (canal ${indice + 1}): error ${a.error}`)
    avisar(String(a.error) === '429' ? 'rechazado' : 'raro')
  }
  return c
}


// ---------- Envío al PRIVADO de cada persona (la persona pone su número en la página) ----------
// Una sola fila para todos: 75 por minuto (uno cada 0.8 s). Tras mandarlo, el bot BORRA ese chat de su lado
// (la persona conserva el sticker) para que el WhatsApp del bot no se llene de chats.
const PRIVADO_POR_MINUTO = 75
const INTERVALO_PRIVADO_MS = Math.round(60000 / PRIVADO_POR_MINUTO)
const BORRAR_CHAT_TRAS_MS = 4000 // espera unos segundos a que salga bien antes de borrar el chat
const MAX_INTENTOS_PRIVADO = 3
const ARCHIVO_PRIVADO = path.join(CARPETA_DATOS, 'cola_privado.json')
// En los logs el número va tapado a medias (privacidad), p. ej. 52******4567
export const tapar = (n) => {
  const d = String(n || '').replace(/\D/g, '')
  return d.length > 6 ? d.slice(0, 2) + '*'.repeat(d.length - 6) + d.slice(-4) : '***'
}

function crearColaPrivada() {
  const cola = []
  const c = { enviados: 0, errores: 0, borrados: 0, errBorrar: 0, ackError: 0, recibidos: 0, numerosMal: 0, largo: () => cola.length, ids: new Map() }
  let mandando = false
  let ultimo = 0
  let guardando = null
  function guardar() {
    if (guardando) return
    guardando = setTimeout(() => {
      guardando = null
      const datos = cola.filter((i) => i.directo).map((i) => ({ jid: i.jid, numero: i.numero, id: i.id, trabajoId: i.trabajoId, directo: i.directo, tanda: TANDA_FILA }))
      fsp.writeFile(ARCHIVO_PRIVADO + '.tmp', JSON.stringify(datos)).then(() => fsp.rename(ARCHIVO_PRIVADO + '.tmp', ARCHIVO_PRIVADO)).catch(() => {})
    }, 1000)
  }
  c.leerGuardados = () => {
    try {
      return JSON.parse(fs.readFileSync(ARCHIVO_PRIVADO, 'utf8'))
    } catch (e) {
      return []
    }
  }
  c.posicion = (trabajoId) => cola.findIndex((i) => i.trabajoId === trabajoId)

  // Borra el chat del lado del bot (la otra persona conserva el sticker)
  async function borrarChat(jid, id, ts, numero) {
    try {
      await sock.chatModify({ delete: true, lastMessages: [{ key: { remoteJid: jid, fromMe: true, id }, messageTimestamp: ts }] }, jid)
      c.borrados++
      console.log(`[privado] chat borrado con ${tapar(numero)}`)
    } catch (e) {
      c.errBorrar++
      console.log(`[privado] ⚠️ no se pudo borrar el chat con ${tapar(numero)}: ${e?.message || e}`)
    }
  }

  async function bombear() {
    if (mandando) return
    mandando = true
    try {
      while (cola.length) {
        const item = cola[0]
        const falta = ultimo + INTERVALO_PRIVADO_MS - Date.now()
        if (falta > 0) await dormir(falta)
        ultimo = Date.now()
        if (!sock?.user) {
          console.log('[privado] el bot está desconectado: espero 5 s para seguir con la fila')
          await dormir(5000)
          continue
        }
        if (item.intentos) item.id = nuevoId()
        item.intentos++
        const t0 = Date.now()
        try {
          const mensaje = item.mensaje || armarMensajePrivado(item.jid, item.directo)
          const ts = Math.floor(Date.now() / 1000)
          c.ids.set(item.id, item.numero)
          await sock.relayMessage(item.jid, mensaje, { messageId: item.id })
          cola.shift()
          guardar()
          c.enviados++
          console.log(`[privado] ✅ sticker enviado a ${tapar(item.numero)} en ${Date.now() - t0} ms (intento ${item.intentos}, esperó ${Math.round((Date.now() - item.desde) / 1000)} s en fila, quedan ${cola.length})`)
          item.enviado?.()
          const { jid, id, numero } = item
          setTimeout(() => borrarChat(jid, id, ts, numero), BORRAR_CHAT_TRAS_MS)
          setTimeout(() => c.ids.delete(id), 60000)
        } catch (e) {
          c.errores++
          console.log(`[privado] ❌ error al mandar a ${tapar(item.numero)} (intento ${item.intentos}/${MAX_INTENTOS_PRIVADO}): ${e?.message || e}`)
          if (item.intentos >= MAX_INTENTOS_PRIVADO) {
            cola.shift()
            guardar()
            item.fallo?.(new Error('No se pudo mandar a tu WhatsApp'))
          } else await dormir(1500)
        }
      }
    } finally {
      mandando = false
    }
  }

  // `mensaje` ya armado (método viejo) o `directo` (lo subió el celular, se arma al mandar)
  c.publicar = (jid, numero, { mensaje = null, directo = null, id = nuevoId(), trabajoId = null } = {}) =>
    new Promise((resolve, reject) => {
      cola.push({ jid, numero, mensaje, directo, id, trabajoId, desde: Date.now(), intentos: 0, enviado: resolve, fallo: reject })
      guardar()
      bombear()
    })
  return c
}
const colaPrivada = crearColaPrivada()
const infoPrivado = (delante = colaPrivada.largo()) => ({
  privado: true,
  nombre: 'tu WhatsApp',
  delante,
  minutos: Math.max(1, Math.ceil(((delante + 1) * INTERVALO_PRIVADO_MS) / 60000))
})

// Revisa que el número tenga WhatsApp (se guarda la respuesta 1 hora para no preguntar de más)
const cacheNumeros = new Map()
async function revisarNumero(numero) {
  const n = String(numero || '').replace(/\D/g, '')
  if (n.length < 8 || n.length > 15) return { ok: false, motivo: 'largo' }
  const guardado = cacheNumeros.get(n)
  if (guardado && Date.now() - guardado.t < 3600000) return guardado.r
  const t0 = Date.now()
  const res = await sock.onWhatsApp(n)
  const r = res?.[0]?.exists ? { ok: true, jid: res[0].jid, numero: n } : { ok: false, motivo: 'sin_whatsapp' }
  console.log(`[privado] número ${tapar(n)}: ${r.ok ? 'sí tiene WhatsApp' : 'NO tiene WhatsApp'} (${Date.now() - t0} ms)`)
  cacheNumeros.set(n, { t: Date.now(), r })
  if (cacheNumeros.size > 5000) cacheNumeros.clear()
  return r
}
const porNumero = new Map() // número → trabajo en fila (1 por número)

// Los canales se crean aquí, con su cola; el id y el nombre se llenan cuando el bot lee cada canal (prepararCanal)
CODIGOS_CANALES.forEach((invitacion, indice) => canales.push({ indice, invitacion, id: null, nombre: null, cola: crearColaCanal(indice) }))

// Cada aviso de WhatsApp lo recibe la cola del canal al que pertenece ese mensaje
function alRecibirAck(a) {
  for (const canal of canales) if (canal.cola.esperandoAck.has(a.id)) return canal.cola.alRecibirAck(a)
  if (colaPrivada.ids.has(a.id)) {
    if (a.error) {
      colaPrivada.ackError++
      console.log(`[privado] ⚠️ WhatsApp RECHAZÓ el sticker para ${tapar(colaPrivada.ids.get(a.id))}: error ${a.error}`)
    }
    return
  }
  if (a.error) console.log(`[ack] WhatsApp RECHAZÓ un mensaje que ya no se esperaba: error ${a.error}`)
}

// Los canales que ya se leyeron bien (los que pueden recibir stickers)
const canalesListos = () => canales.filter((c) => c.id)
// Reparte los stickers de uno en uno entre los canales listos: 1, 2, 1, 2…
function elegirCanal() {
  const listos = canalesListos()
  return listos.length ? listos[siguienteCanal++ % listos.length] : null
}
const infoCanal = (i) => {
  const c = canales[i]
  if (!c) return null
  const delante = c.cola.largo()
  return {
    indice: c.indice,
    total: canalesListos().length || 1,
    nombre: c.nombre || 'el canal',
    link: `https://whatsapp.com/channel/${c.invitacion}`,
    delante, // stickers que van antes en la fila de ese canal
    minutos: Math.max(1, Math.ceil(((delante + 1) * INTERVALO_MS) / 60000)) // tiempo estimado hasta que se publique
  }
}

// Resumen cada 30 s (solo si hubo movimiento) para ver cuántos acepta y cuántos rechaza WhatsApp en cada canal
setInterval(() => {
  for (const canal of canales) {
    const c = canal.cola
    if (c.publicados || c.rechazados) console.log(`[canal ${canal.indice + 1}] últimos 30 s: ${c.publicados} publicados, ${c.rechazados} intentos rechazados por WhatsApp (se reintentan), en cola ${c.largo()}`)
    c.publicados = 0
    c.rechazados = 0
  }
  const p = colaPrivada
  if (p.enviados || p.errores || p.recibidos || p.borrados || p.errBorrar || p.ackError || p.numerosMal || p.largo())
    console.log(`[privado] últimos 30 s: ${p.recibidos} recibidos, ${p.enviados} enviados, ${p.errores} errores al mandar, ${p.ackError} rechazados por WhatsApp, ${p.borrados} chats borrados (${p.errBorrar} sin poder borrar), ${p.numerosMal} números mal, en cola ${p.largo()}`)
  p.enviados = p.errores = p.borrados = p.errBorrar = p.ackError = p.recibidos = p.numerosMal = 0
}, 30 * 1000).unref()

// Lee cada canal con su enlace. El bot tiene que ser dueño o administrador de cada canal para poder publicar.
export async function prepararCanal(s) {
  for (const canal of canales) {
    if (canal.id) continue
    try {
      const info = await s.newsletterMetadata('invite', canal.invitacion)
      if (!info?.id) throw new Error('no encontré el canal')
      canal.id = info.id
      canal.nombre = info.thread_metadata?.name?.text || 'el canal'
      const rol = info.viewer_metadata?.role || '?'
      console.log(`[web] canal ${canal.indice + 1} de stickers listo: ${canal.nombre} (${canal.id}), el bot es: ${rol}`)
      if (!/owner|admin/i.test(rol)) console.log(`[web] ⚠️ el bot NO es administrador del canal ${canal.indice + 1}: no va a poder publicar ahí`)
    } catch (e) {
      console.log(`[web] no se pudo preparar el canal ${canal.indice + 1}:`, e?.message || e, '— reintento en 1 min')
      setTimeout(() => sock === s && !canal.id && prepararCanal(s), 60 * 1000)
    }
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
    const listo = () => sock?.user && (trabajo.vip || trabajo.jidPrivado || canales[0]?.id)
    for (let i = 0; i < 24 && !listo(); i++) await new Promise((r) => setTimeout(r, 5000))
    if (!listo()) throw new Error('bot desconectado')
    t.estado = 'enviando'
    const datos = await fsp.readFile(trabajo.ruta)
    const sticker = ponerDatosSticker(datos.subarray(0, trabajo.tamSticker), PAQUETE, AUTOR)
    const audio = datos.length > trabajo.tamSticker ? datos.subarray(trabajo.tamSticker) : null
    // El canal ya se eligió al recibir el sticker (así la página le dice a la persona a cuál ir). Si ese canal no está listo, va al 1.
    if (trabajo.jidPrivado) {
      await enviarSticker(sock, trabajo.jidPrivado, { sticker, audio, segundos: trabajo.segundos, maximo: MAX_SEGUNDOS, relay: (jid, m, o) => colaPrivada.publicar(jid, trabajo.numero, { mensaje: m, id: o.messageId, trabajoId: trabajo.id }) })
      t.estado = 'listo'
      contarSticker()
      t.mensaje = 'Tu sticker ya llegó a tu WhatsApp'
      if (porNumero.get(trabajo.numero) === trabajo.id) porNumero.delete(trabajo.numero)
      console.log(`[web] sticker (método viejo) mandado al privado de ${tapar(trabajo.numero)} en ${((Date.now() - inicio) / 1000).toFixed(1)}s`)
      return
    }
    const canal = trabajo.vip ? null : canales[trabajo.canal]?.id ? canales[trabajo.canal] : canales[0]
    await enviarSticker(sock, trabajo.vip ? VIP_JID : canal.id, { sticker, audio, segundos: trabajo.segundos, maximo: MAX_SEGUNDOS, relay: trabajo.vip ? null : (jid, m, o) => canal.cola.publicar(jid, m, o.messageId) })
    t.estado = 'listo'
    contarSticker()
    t.mensaje = `Tu sticker ya fue mandado a ${canal?.nombre || 'el chat prioritario'}, ya puedes ir a fijarte`
    console.log(`[web] sticker ${trabajo.vip ? 'PRIORITARIO ' : ''}enviado en ${((Date.now() - inicio) / 1000).toFixed(1)}s (${(sticker.length / 1024).toFixed(0)} KB${audio ? '' : ', sin audio'}), quedan ${fila.length}${filaVip.length ? ` (+${filaVip.length} prioritarios)` : ''}`)
  } catch (e) {
    t.estado = 'error'
    t.mensaje = trabajo.jidPrivado ? 'No se pudo mandar el sticker a tu WhatsApp, intenta de nuevo' : 'No se pudo mandar el sticker al canal, intenta de nuevo'
    console.log(`[web] error al enviar${trabajo.numero ? ' al privado de ' + tapar(trabajo.numero) : ''}:`, e?.message || e)
    if (trabajo.numero && porNumero.get(trabajo.numero) === trabajo.id) porNumero.delete(trabajo.numero)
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
  const nCanales = Math.max(1, canalesListos().length) // con 2 canales caben el doble de stickers a la vez
  while (ocupados < A_LA_VEZ * nCanales && enVuelo < MAX_EN_VUELO * nCanales && (filaVip.length || fila.length)) {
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
  'Access-Control-Allow-Headers': 'Content-Type, X-Cliente, X-Tam-Sticker, X-Segundos, X-Vip, X-Numero',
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
  // Privado: si trae número, se revisa que tenga WhatsApp antes de recibir el archivo
  let privado = null
  const numeroCrudo = String(req.headers['x-numero'] || '').replace(/\D/g, '')
  if (numeroCrudo && !vip) {
    if (!sock?.user) {
      req.resume()
      return responder(res, 503, { error: 'El bot no está conectado' })
    }
    privado = await revisarNumero(numeroCrudo).catch((e) => {
      console.log('[privado] error al revisar número:', e?.message || e)
      return null
    })
    if (!privado) {
      req.resume()
      return responder(res, 503, { error: 'No pude revisar tu número, intenta otra vez', reintentar: true })
    }
    if (!privado.ok) {
      req.resume()
      colaPrivada.numerosMal++
      return responder(res, 422, { error: privado.motivo === 'largo' ? 'Ese número no está completo. Revisa tu país y tu número.' : 'Ese número no tiene WhatsApp. Revisa que esté bien escrito (con el país correcto).', campo: 'numero' })
    }
    const suyo = trabajos.get(porNumero.get(privado.numero))
    if (suyo && (suyo.estado === 'en_fila' || suyo.estado === 'enviando')) {
      req.resume()
      return responder(res, 429, { error: 'Ese número ya tiene un sticker en camino. Espera a que llegue.', id: porNumero.get(privado.numero) })
    }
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
    const ti = trabajos.get(igual)
    return responder(res, 202, { id: igual, canal: vip ? null : ti?.privado ? infoPrivado() : infoCanal(ti?.canal ?? 0) })
  }

  if (privado) {
    trabajos.set(id, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente, privado: true, numero: privado.numero })
    porHuella.set(huella, id)
    if (cliente) porCliente.set(cliente, id)
    porNumero.set(privado.numero, id)
    colaPrivada.recibidos++
    fila.push({ id, ruta, tamSticker, segundos, vip: false, jidPrivado: privado.jid, numero: privado.numero })
    console.log(`[web] sticker (método viejo, el bot lo sube) para el privado de ${tapar(privado.numero)}: ${(tamSticker / 1024).toFixed(0)} KB, en fila: ${fila.length}`)
    responder(res, 202, { id, canal: infoPrivado(fila.length + colaPrivada.largo()) })
    return siguiente()
  }
  const canalElegido = vip ? 0 : (elegirCanal()?.indice ?? 0) // reparte de uno en uno: 1, 2, 1, 2…
  trabajos.set(id, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente, canal: canalElegido })
  porHuella.set(huella, id)
  if (cliente) porCliente.set(cliente, id)
  ;(vip ? filaVip : fila).push({ id, ruta, tamSticker, segundos, vip, canal: canalElegido })
  console.log(`[web] sticker ${vip ? 'PRIORITARIO ' : ''}recibido (${(tamSticker / 1024).toFixed(0)} KB, audio ${((total - tamSticker) / 1024).toFixed(0)} KB), en fila: ${fila.length}${filaVip.length ? ` (+${filaVip.length} prioritarios)` : ''}`)
  responder(res, 202, { id, canal: vip ? null : infoCanal(canalElegido) })
  siguiente()
}

// ---------- Subida directa: el celular sube el sticker a WhatsApp y el bot solo lo publica ----------
// Así el internet del bot (que es el límite) ya no carga con los archivos pesados.
// El sticker entra a la fila de su canal y se guarda en disco hasta que WhatsApp lo acepta: si el bot se reinicia, no se pierde.
const MAX_AUDIO_DIRECTO = MAX_AUDIO

function leerJson(req, maximo = 8192) {
  return new Promise((resolve, reject) => {
    let total = 0
    const partes = []
    req.on('data', (p) => {
      total += p.length
      if (total > maximo) {
        reject(new Error('muy grande'))
        req.destroy()
      } else partes.push(p)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(partes).toString('utf8')))
      } catch (e) {
        reject(e)
      }
    })
    req.on('error', reject)
  })
}

// Revisa los datos de un archivo que el celular dice haber subido a WhatsApp (solo guarda texto y números ya validados)
function archivoSubido(a, maximo) {
  if (!a || typeof a !== 'object') return null
  let host
  try {
    host = new URL(a.url).hostname
  } catch (e) {
    return null
  }
  const sha = Buffer.from(String(a.sha256 || ''), 'base64')
  const largo = Number(a.length)
  if (!/\.whatsapp\.net$/.test(host) || !String(a.directPath || '').startsWith('/') || sha.length !== 32) return null
  if (!Number.isInteger(largo) || largo <= 0 || largo > maximo) return null
  return { url: String(a.url), directPath: String(a.directPath), sha256: sha.toString('base64'), length: largo }
}

// Lo mismo, para el privado: el celular lo sube CIFRADO y manda la llave (mediaKey) y las huellas
function archivoCifrado(a, maximo) {
  const base = archivoSubido(a, maximo + 32)
  if (!base) return null
  const enc = Buffer.from(String(a.encSha256 || ''), 'base64')
  const llave = Buffer.from(String(a.mediaKey || ''), 'base64')
  if (enc.length !== 32 || llave.length !== 32) return null
  return { ...base, encSha256: enc.toString('base64'), mediaKey: llave.toString('base64'), length: Number(a.length) }
}
function armarMensajePrivado(jid, d) {
  const ts = Math.floor(Date.now() / 1000)
  const aArchivo = (x) => ({
    url: x.url,
    directPath: x.directPath,
    mediaKey: Buffer.from(x.mediaKey, 'base64'),
    fileEncSha256: Buffer.from(x.encSha256, 'base64'),
    fileSha256: Buffer.from(x.sha256, 'base64'),
    fileLength: x.length,
    mediaKeyTimestamp: ts
  })
  const contenido = {
    stickerMessage: {
      ...aArchivo(d.sticker),
      mimetype: 'image/webp',
      isAnimated: true,
      stickerSentTs: Date.now(),
      ...(d.audio ? { audioMessage: { ...aArchivo(d.audio), mimetype: 'audio/ogg; codecs=opus', seconds: d.segundos } } : {})
    }
  }
  return generateWAMessageFromContent(jid, contenido, { userJid: sock.user.id }).message
}

// Arma el mensaje de WhatsApp (sticker con el audio dentro) a partir de lo que subió el celular
function armarMensajeDirecto(jid, d) {
  const aArchivo = (x) => ({ url: x.url, directPath: x.directPath, fileSha256: Buffer.from(x.sha256, 'base64'), fileLength: x.length })
  const contenido = {
    stickerMessage: {
      ...aArchivo(d.sticker),
      mimetype: 'image/webp',
      isAnimated: true,
      stickerSentTs: Date.now(),
      ...(d.audio ? { audioMessage: { ...aArchivo(d.audio), mimetype: 'audio/ogg; codecs=opus', seconds: d.segundos } } : {})
    }
  }
  return generateWAMessageFromContent(jid, contenido, { userJid: sock.user.id }).message
}

// Cuando WhatsApp acepta (o definitivamente rechaza) el sticker, se actualiza su estado para la página
function engancharTrabajo(promesa, trabajoId) {
  promesa
    .then(() => {
      const t = trabajos.get(trabajoId)
      if (!t) return
      t.estado = 'listo'
      t.mensaje = t.privado ? 'Tu sticker ya llegó a tu WhatsApp' : `Tu sticker ya fue mandado a ${canales[t.canal]?.nombre || 'el canal'}, ya puedes ir a fijarte`
      contarSticker()
      if (t.cliente && porCliente.get(t.cliente) === trabajoId) porCliente.delete(t.cliente)
      if (t.numero && porNumero.get(t.numero) === trabajoId) porNumero.delete(t.numero)
    })
    .catch(() => {
      const t = trabajos.get(trabajoId)
      if (!t) return
      t.estado = 'error'
      t.mensaje = t.privado ? 'No se pudo mandar el sticker a tu WhatsApp, intenta de nuevo' : 'No se pudo mandar el sticker al canal, intenta de nuevo'
      if (t.cliente && porCliente.get(t.cliente) === trabajoId) porCliente.delete(t.cliente)
      if (t.numero && porNumero.get(t.numero) === trabajoId) porNumero.delete(t.numero)
      if (porHuella.get(t.huella) === trabajoId) porHuella.delete(t.huella) // si falló, se puede reintentar
    })
}

// Al arrancar, vuelve a poner en su fila los stickers que estaban esperando cuando se reinició el bot
function restaurarColas() {
  for (const canal of canales) {
    for (const g of canal.cola.leerGuardados()) {
      if (!g?.directo || !g.trabajoId || trabajos.has(g.trabajoId)) continue
      if (g.tanda !== TANDA_FILA) continue // la fila se vació a propósito (cambió TANDA_FILA)
      if (g.invitacion !== canal.invitacion) continue // eran de otro canal (por ejemplo uno que cerraron): no se mandan al canal nuevo
      const huella = 'd:' + Buffer.from(g.directo.sticker.sha256, 'base64').toString('hex')
      trabajos.set(g.trabajoId, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente: null, canal: canal.indice })
      porHuella.set(huella, g.trabajoId)
      engancharTrabajo(canal.cola.publicar(g.jid, null, g.id, { trabajoId: g.trabajoId, directo: g.directo }), g.trabajoId)
    }
    const n = canal.cola.largo()
    if (n) console.log(`[canal ${canal.indice + 1}] se recuperaron ${n} stickers que estaban en la fila antes del reinicio`)
  }
  for (const g of colaPrivada.leerGuardados()) {
    if (!g?.directo || !g.trabajoId || g.tanda !== TANDA_FILA || trabajos.has(g.trabajoId)) continue
    const huella = 'p:' + g.numero + ':' + Buffer.from(g.directo.sticker.sha256, 'base64').toString('hex')
    trabajos.set(g.trabajoId, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente: null, privado: true, numero: g.numero })
    porHuella.set(huella, g.trabajoId)
    porNumero.set(g.numero, g.trabajoId)
    engancharTrabajo(colaPrivada.publicar(g.jid, g.numero, { directo: g.directo, id: g.id, trabajoId: g.trabajoId }), g.trabajoId)
  }
  if (colaPrivada.largo()) console.log(`[privado] se recuperaron ${colaPrivada.largo()} stickers que estaban en la fila antes del reinicio`)
}

async function permisoDirecto(req, res) {
  if (PAUSADO) return responder(res, 423, { error: 'La página está en pausa, vuelve más tarde' })
  if (!sock?.user) return responder(res, 503, { error: 'El bot no está conectado' })
  const info = await sock.refreshMediaConn(false)
  const host = info?.hosts?.[0]?.hostname
  if (!host || !info.auth) return responder(res, 503, { error: 'No hay permiso de subida ahora' })
  responder(res, 200, { host, auth: info.auth })
}

async function publicarDirecto(req, res) {
  if (PAUSADO) return responder(res, 423, { error: 'La página está en pausa, vuelve más tarde' })
  if (!sock?.user) return responder(res, 503, { error: 'El bot no está conectado' })
  let d
  try {
    d = await leerJson(req)
  } catch (e) {
    return responder(res, 400, { error: 'Datos no válidos' })
  }
  if (d.numero) return publicarPrivado(req, res, d)
  if (!canales[0]?.id) return responder(res, 503, { error: 'El bot no está conectado' })
  const sticker = archivoSubido(d.sticker, MAX_STICKER)
  const audio = d.audio ? archivoSubido(d.audio, MAX_AUDIO_DIRECTO) : null
  if (!sticker || (d.audio && !audio)) return responder(res, 400, { error: 'Datos del sticker no válidos' })
  const segundos = Math.max(1, Math.round(Math.min(MAX_SEGUNDOS, Number(d.segundos) || MAX_SEGUNDOS)))
  const cliente = String(req.headers['x-cliente'] || '').slice(0, 64) || null
  const huella = 'd:' + Buffer.from(sticker.sha256, 'base64').toString('hex')

  // El mismo sticker exacto ya está en la fila (o ya salió): no se manda dos veces
  const igual = porHuella.get(huella)
  if (igual && trabajos.has(igual)) return responder(res, 200, { id: igual, canal: infoCanal(trabajos.get(igual).canal ?? 0), repetido: true })
  // Solo 1 sticker en la fila por persona
  const pendiente = cliente && trabajos.get(porCliente.get(cliente))
  if (pendiente && (pendiente.estado === 'en_fila' || pendiente.estado === 'enviando')) {
    return responder(res, 429, { error: 'Ya tienes un sticker en la fila. Espera a que se mande para hacer otro', id: porCliente.get(cliente) })
  }

  const canal = elegirCanal() // reparte de uno en uno: 1, 2, 1, 2…
  if (!canal) return responder(res, 503, { error: 'El bot no está conectado' })
  const directo = { sticker, audio, segundos }
  const trabajoId = randomUUID()
  trabajos.set(trabajoId, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente, canal: canal.indice })
  porHuella.set(huella, trabajoId)
  if (cliente) porCliente.set(cliente, trabajoId)
  const delante = canal.cola.largo()
  engancharTrabajo(canal.cola.publicar(canal.id, null, undefined, { trabajoId, directo }), trabajoId)
  console.log(`[web] sticker DIRECTO recibido (${(sticker.length / 1024).toFixed(0)} KB${audio ? '' : ', sin audio'}) → canal ${canal.indice + 1}, delante: ${delante}`)
  const info = infoCanal(canal.indice)
  info.delante = delante // lo que había delante cuando entró
  info.minutos = Math.max(1, Math.ceil(((delante + 1) * INTERVALO_MS) / 60000))
  responder(res, 202, { id: trabajoId, canal: info })
}

// Sticker subido (cifrado) por el celular para mandarse al privado de la persona
async function publicarPrivado(req, res, d) {
  const sticker = archivoCifrado(d.sticker, MAX_STICKER)
  const audio = d.audio ? archivoCifrado(d.audio, MAX_AUDIO_DIRECTO) : null
  if (!sticker || (d.audio && !audio)) {
    console.log('[privado] datos del sticker no válidos (subida cifrada)')
    return responder(res, 400, { error: 'Datos del sticker no válidos' })
  }
  const r = await revisarNumero(d.numero).catch((e) => {
    console.log('[privado] error al revisar número:', e?.message || e)
    return null
  })
  if (!r) return responder(res, 503, { error: 'No pude revisar tu número, intenta otra vez' })
  if (!r.ok) {
    colaPrivada.numerosMal++
    return responder(res, 422, { error: r.motivo === 'largo' ? 'Ese número no está completo. Revisa tu país y tu número.' : 'Ese número no tiene WhatsApp. Revisa que esté bien escrito (con el país correcto).', campo: 'numero' })
  }
  const segundos = Math.max(1, Math.round(Math.min(MAX_SEGUNDOS, Number(d.segundos) || MAX_SEGUNDOS)))
  const cliente = String(req.headers['x-cliente'] || '').slice(0, 64) || null
  const huella = 'p:' + r.numero + ':' + Buffer.from(sticker.sha256, 'base64').toString('hex')
  const igual = porHuella.get(huella)
  if (igual && trabajos.has(igual)) return responder(res, 200, { id: igual, canal: infoPrivado(), repetido: true })
  const pendiente = cliente && trabajos.get(porCliente.get(cliente))
  if (pendiente && (pendiente.estado === 'en_fila' || pendiente.estado === 'enviando')) {
    return responder(res, 429, { error: 'Ya tienes un sticker en camino. Espera a que llegue para hacer otro', id: porCliente.get(cliente) })
  }
  const suyo = trabajos.get(porNumero.get(r.numero))
  if (suyo && (suyo.estado === 'en_fila' || suyo.estado === 'enviando')) {
    return responder(res, 429, { error: 'Ese número ya tiene un sticker en camino. Espera a que llegue.', id: porNumero.get(r.numero) })
  }
  const trabajoId = randomUUID()
  trabajos.set(trabajoId, { estado: 'en_fila', mensaje: '', creado: Date.now(), huella, cliente, privado: true, numero: r.numero })
  porHuella.set(huella, trabajoId)
  if (cliente) porCliente.set(cliente, trabajoId)
  porNumero.set(r.numero, trabajoId)
  const delante = colaPrivada.largo()
  colaPrivada.recibidos++
  engancharTrabajo(colaPrivada.publicar(r.jid, r.numero, { directo: { sticker, audio, segundos }, trabajoId }), trabajoId)
  console.log(`[privado] sticker recibido para ${tapar(r.numero)} (${(sticker.length / 1024).toFixed(0)} KB${audio ? '' : ', sin audio'}), delante: ${delante}`)
  responder(res, 202, { id: trabajoId, canal: infoPrivado(delante) })
}

function estado(url, res) {
  const id = url.searchParams.get('id')
  const t = trabajos.get(id)
  if (!t) return responder(res, 404, { error: 'No encontré ese sticker' })
  const iVip = filaVip.findIndex((x) => x.id === id)
  const iNormal = fila.findIndex((x) => x.id === id)
  const antes = iVip >= 0 ? iVip : iNormal >= 0 ? filaVip.length + iNormal : -1
  if (t.privado) {
    const pos = t.estado === 'en_fila' ? colaPrivada.posicion(id) : -1
    const delante = pos >= 0 ? pos : antes >= 0 ? antes : 0
    return responder(res, 200, { estado: t.estado, mensaje: t.mensaje, antes: delante, canal: infoPrivado(delante) })
  }
  const posCanal = t.estado === 'en_fila' ? canales[t.canal ?? 0]?.cola.posicion(id) ?? -1 : -1
  responder(res, 200, { estado: t.estado, mensaje: t.mensaje, antes: posCanal >= 0 ? posCanal : antes >= 0 ? antes : 0, canal: infoCanal(t.canal ?? 0) })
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
  '/logo.png': 'image/png',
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
  restaurarColas()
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
    if (req.method === 'GET' && VIP_CLAVE && url.pathname === `/vip/${VIP_CLAVE}`) return servirArchivo(res, 'stickers-con-sonido/index.html', 'text/html; charset=utf-8', 'no-store')
    // Archivos que usa esa página (app instalable e íconos)
    if (req.method === 'GET' && ESTATICOS[url.pathname]) return servirArchivo(res, url.pathname.slice(1), ESTATICOS[url.pathname], 'public, max-age=3600')
    if (req.method === 'GET' && url.pathname === '/api/info') {
      const suyo = porCliente.get(url.searchParams.get('cliente'))
      const t = suyo && trabajos.get(suyo)
      const pendiente = t && (t.estado === 'en_fila' || t.estado === 'enviando') ? suyo : null
      return responder(res, 200, { conectado: !PAUSADO && !!sock?.user, privado: true, porMinuto: PRIVADO_POR_MINUTO, grupo: canales[0]?.nombre || null, maxSegundos: MAX_SEGUNDOS, enFila: fila.length + filaVip.length + enVuelo + colaPrivada.largo() + canales.reduce((n, c) => n + c.cola.largo(), 0), enFilaVip: filaVip.length, pendiente, canal: `https://whatsapp.com/channel/${CANAL_INVITACION}`, hoy: stickersHoy() })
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
    if (req.method === 'POST' && url.pathname === '/api/directo/permiso') return permisoDirecto(req, res).catch(() => responder(res, 500, { error: 'Error al dar el permiso' }))
    if (req.method === 'POST' && url.pathname === '/api/directo/publicar') return publicarDirecto(req, res).catch((e) => { console.log('[web] error al publicar directo:', e?.message || e); responder(res, 500, { error: 'No se pudo mandar el sticker' }) })
    if (req.method === 'GET' && url.pathname === '/api/estado') return estado(url, res)
    responder(res, 404, { error: 'No existe' })
  })
  servidor.requestTimeout = 2 * 60 * 1000
  servidor.listen(PUERTO, () => console.log(`[web] página de stickers en el puerto ${PUERTO}${VIP_CLAVE ? ' (página prioritaria activa)' : ''}`))
  servidor.on('error', (e) => console.log('[web] no se pudo abrir la página:', e?.message || e))
}
