import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  Browsers,
  makeCacheableSignalKeyStore
} from '@itsliaaa/baileys'
import pino from 'pino'
import readline from 'readline'
import fs from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { iniciarWeb, actualizarConexion, prepararCanal } from './lib/web.js'
import { restaurarSesion, iniciarRespaldo, marcarCambio, respaldarSesion } from './lib/respaldo.js'
import { datosGrupoGuardados, escucharGrupos, cacheDispositivos, recibosRapidos, contarNodos } from './lib/cache.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CARPETA_SESION = process.env.SESION_DIR || path.join(__dirname, 'sesion_bot')
// Segundo bot (opcional): con su propia carpeta de sesión y, si se quiere, otro número (NUMERO_2).
// Solo se prende si existe la variable SESION_DIR_2. Se vincula con su propio código de 8 dígitos.
const CARPETA_SESION_2 = process.env.SESION_DIR_2 || null
const PREFIJO = '#'

// Borra la sesión del número anterior (+52 294 199 2629), que ya no se usa
const SESION_VIEJA = '/data/sesion_erzabot'
if (path.resolve(CARPETA_SESION) !== SESION_VIEJA && fs.existsSync(SESION_VIEJA)) {
  fs.rmSync(SESION_VIEJA, { recursive: true, force: true })
  console.log('🗑️ Sesión del número anterior borrada')
}

// Grupos donde el bot no responde a nada (códigos de sus enlaces de invitación)
const GRUPOS_IGNORADOS = ['GDQuWpvGBbWI4JcpNKghzG', 'CpIIZ50p0gsBmyI7FQraBT']
const jidsIgnorados = new Set()

const comandos = new Map()
const pidiendoCodigo = [false, false] // uno por sesión

async function cargarComandos(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name)
    if (entrada.isDirectory()) {
      await cargarComandos(ruta)
    } else if (entrada.name.endsWith('.js')) {
      const mod = await import(pathToFileURL(ruta).href)
      const cmd = mod.default
      if (cmd?.name) {
        comandos.set(cmd.name, cmd)
        for (const a of cmd.alias || []) comandos.set(a, cmd)
      }
    }
  }
}

// Convierte los enlaces de invitación en el ID de cada grupo
async function cargarGruposIgnorados(sock) {
  for (const codigo of GRUPOS_IGNORADOS) {
    try {
      const info = await sock.groupGetInviteInfo(codigo)
      if (info?.id) jidsIgnorados.add(info.id)
    } catch (e) {
      console.log(`No se pudo leer el enlace ${codigo}:`, e?.message || e)
    }
  }
  console.log(`Grupos ignorados: ${jidsIgnorados.size}/${GRUPOS_IGNORADOS.length}`)
}

function preguntar(texto) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })
  return new Promise((resolve) =>
    rl.question(texto, (r) => {
      rl.close()
      resolve(r)
    })
  )
}

const llavesEnMemoria = [null, null]
let segundoIniciado = false

// indice 0 = bot principal (responde comandos); indice 1 = segundo bot (solo publica stickers)
async function iniciar(indice = 0) {
  const carpeta = indice ? CARPETA_SESION_2 : CARPETA_SESION
  const { state, saveCreds } = await useMultiFileAuthState(carpeta)
  // Cualquier cambio de llaves o credenciales se marca para el respaldo (Hugging Face)
  const guardarLlaves = state.keys.set.bind(state.keys)
  state.keys.set = async (datos) => {
    marcarCambio()
    return guardarLlaves(datos)
  }
  const { version } = await fetchLatestBaileysVersion()

  const logger = pino({ level: 'silent' })
  const sock = makeWASocket({
    version,
    logger,
    // Llaves en memoria: antes cada envío leía cientos de archivos del disco.
    // Se conserva entre reconexiones para no volver a cargar todo desde cero.
    auth: { creds: state.creds, keys: (llavesEnMemoria[indice] ||= makeCacheableSignalKeyStore(state.keys, logger)) },
    cachedGroupMetadata: datosGrupoGuardados,
    userDevicesCache: cacheDispositivos,
    browser: Browsers.ubuntu('Chrome'),
    printQRInTerminal: false,
    markOnlineOnConnect: false
  })

  sock.ev.on('creds.update', async () => {
    marcarCambio()
    await saveCreds()
  })
  escucharGrupos(sock)
  recibosRapidos(sock)
  contarNodos(sock)

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    // Primera vez: pedir número y generar código de 8 dígitos
    if (qr && !sock.authState.creds.registered && !pidiendoCodigo[indice]) {
      pidiendoCodigo[indice] = true
      // El bot 2 puede ser otro número (NUMERO_2); si no se pone, usa el mismo que el bot 1
      const entrada =
        (indice ? process.env.NUMERO_2 : '') ||
        process.env.NUMERO ||
        (await preguntar(
          '\nEscribe tu número con código de país, sin + ni espacios (ej: 521234567890): '
        ))
      const numero = entrada.replace(/\D/g, '')
      try {
        const codigo = await sock.requestPairingCode(numero)
        console.log(`\nTu código de vinculación${indice ? ` (BOT 2, número ${numero})` : ''}: ${codigo}`)
        console.log('WhatsApp > Dispositivos vinculados > Vincular con número de teléfono\n')
      } catch (e) {
        console.log('Error al pedir el código:', e?.message || e)
        pidiendoCodigo[indice] = false
      }
    }

    if (connection === 'open') {
      console.log(`✅ Bot conectado${CARPETA_SESION_2 ? ` (bot ${indice + 1})` : ''}`)
      respaldarSesion(carpeta, true) // copia inmediata (sobre todo justo después de vincular)
      if (!indice) cargarGruposIgnorados(sock)
      actualizarConexion(sock, indice)
      prepararCanal(sock)
      // El segundo bot arranca cuando el primero ya está conectado, para que los códigos de vinculación salgan de uno en uno
      if (!indice && CARPETA_SESION_2 && !segundoIniciado) {
        segundoIniciado = true
        iniciar(1).catch((e) => console.log('No se pudo iniciar el bot 2:', e?.message || e))
      }
    }

    if (connection === 'close') {
      pidiendoCodigo[indice] = false
      const codigo = lastDisconnect?.error?.output?.statusCode
      if (codigo === DisconnectReason.loggedOut) {
        console.log(`Sesión cerrada${indice ? ' (bot 2)' : ''}. Borrando sesión para vincular de nuevo...`)
        fs.rmSync(carpeta, { recursive: true, force: true })
        llavesEnMemoria[indice] = null // sesión nueva: llaves nuevas
      }
      setTimeout(() => iniciar(indice), 3000)
    }
  })

  // Solo el bot principal responde comandos (si no, cada comando se contestaría dos veces)
  if (indice) return

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return
    for (const m of messages) {
      if (!m.message) continue
      if (jidsIgnorados.has(m.key.remoteJid)) continue

      const texto =
        m.message.conversation ||
        m.message.extendedTextMessage?.text ||
        m.message.imageMessage?.caption ||
        m.message.videoMessage?.caption ||
        ''

      if (!texto.startsWith(PREFIJO)) continue

      const [nombre, ...args] = texto.slice(PREFIJO.length).trim().split(/\s+/)
      const cmd = comandos.get(nombre.toLowerCase())
      if (!cmd) continue

      try {
        await cmd.execute(sock, m, { args, texto, prefijo: PREFIJO, comandos })
      } catch (e) {
        console.log(`Error en #${nombre}:`, e?.message || e)
      }
    }
  })
}

// Interruptor: variable APAGADO=1 = bot apagado (no se conecta a WhatsApp y la página avisa que está apagado).
// Sirve para apagar un servidor (p. ej. Suga) cuando el bot corre en otro (Hugging Face), sin tocar el código.
const APAGADO = process.env.APAGADO === '1'

if (APAGADO) {
  const http = await import('http')
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stickers con sonido</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#120a0c;color:#f3e9eb;font-family:system-ui,sans-serif;text-align:center;padding:16px}h1{font-size:1.4rem;margin:0 0 8px}p{color:#c9b3b8;margin:0}</style></head>
<body><div><h1>⏸️ El bot está apagado por ahora</h1><p>Vuelve más tarde para hacer tu sticker.</p></div></body></html>`
  http
    .createServer((req, res) => {
      if (req.url.startsWith('/api/')) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' })
        return res.end(JSON.stringify({ error: 'El bot está apagado por ahora, vuelve más tarde' }))
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(html)
    })
    .listen(Number(process.env.PORT) || 8080, () => console.log('⏸️ Bot APAGADO (quita la variable APAGADO para prenderlo)'))
} else {
  iniciarWeb()
  await cargarComandos(path.join(__dirname, 'comandos'))
  console.log(`Comandos cargados: ${[...new Set(comandos.values())].length}`)
  await restaurarSesion(CARPETA_SESION) // en Hugging Face: recupera la sesión guardada
  iniciarRespaldo(CARPETA_SESION)
  await iniciar()
}
