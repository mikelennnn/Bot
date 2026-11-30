# Memoria del proyecto Erza-Bot-MD

> Este archivo es la memoria de Claude para este repo. Léelo completo antes de hacer cualquier cosa.
> El dueño habla **español** (México). Responde siempre en español, claro y sin tecnicismos innecesarios.
> Última actualización: 28–29 nov 2026.

## 0. ESTADO ACTUAL (lo primero que hay que saber)

- **La página está ABIERTA y funcionando** (`PAUSADO = false`, sin clase `pausado`). Los stickers se mandan por **subida directa desde el celular** (el bot solo publica; fila por canal guardada en disco, 16/min por canal, reintentos y reenvío automático) con respaldo por el bot.
- **La cuenta de Suga anterior fue BANEADA.** El dueño creó **otra cuenta de Suga** y reconectó el conector.
  Hay que **configurar el proyecto nuevo** (ver §3) y luego:
  1. Cambiar la constante `BOT` de `web/index.html` (hoy `https://or81eiv6z8c6-production-x4lcttoj.us-central1.suga.run`, de la cuenta vieja) por el link nuevo `….suga.run`.
  2. Quitar la pausa (las dos partes de arriba) y subir.
  3. Vincular otra vez el número (el código de 8 dígitos sale en los logs de Suga).
- **Número del bot actual: +57 316 972 8262** (`NUMERO=573169728262`). WhatsApp ya desconectó/baneó: +52 294 199 2629, +1 207 464 5686, +58 424 511 6313, (+51 902 466 542 se usó poco). Tener siempre un número de respaldo.
- **Canal actual: `0029VbEKSqQG3R3pJQIPRx01`** (`CANAL_INVITACION` en `lib/web.js`; también menú, ping y los href de la página). Ya cerraron/banearon 5 canales. Hubo una prueba con 2 canales (reparto 1,2,1,2 y ruleta): cada canal acepta ~16 stickers/min, así que 2 daban ~32/min; se quitó por el baneo y ahora hay un solo canal (el bot sabe manejar varios: `CODIGOS_CANALES`).
- **Pendiente: mudarse a un servidor con más internet** (ver §6). Oracle rechazó 2 tarjetas; se registró en **IBM LinuxONE Community Cloud** (esperando aprobación por correo, 1 día hábil).

## 1. Cómo trabajar con el dueño (muy importante)

- **Quiere los cambios en `main` y subidos ya** ("súbelo ya"). Suga construye solo al hacer push a `main`; Vercel también.
- **Cada push a `main` REINICIA el bot en Suga** (aunque solo cambie la página) y **se pierde la fila** de stickers.
  Si hay mucha fila, avisa y pregunta si sube ya o espera. Junta cambios en un solo push.
- **No hagas cambios que no pidió.** Se molesta ("nunca te dije que lo hagas"). Ej.: le hice un comando `#bloquear` sin que lo pidiera y lo hizo quitar.
  Ofrece opciones, recomienda una, y espera.
- Cuando dice "dime por qué pasa antes de cambiarlo", explica primero y espera.
- Muchas veces prueba algo y luego pide **revertir** ("déjalo como estaba"): hazlo sin discutir.
- Se equivoca de número de opción a veces ("no era la 9, era la 8"): confirma si hay duda.
- Seguridad: **nunca** pidas ni pegues API keys en el chat. Para credenciales usa el formulario seguro.
  OJO: desde el **celular no puede aprobar** permisos de "create environment" (solo sale "Denegar").
- No metas identificadores de modelo en commits/código.
- Usa `rm -f package-lock.json` antes de commitear si hiciste `npm install` (no se sube).

## 2. Qué es el proyecto

Bot de WhatsApp (Baileys) + **página web para hacer stickers con sonido**. La gente entra a la página,
elige un video, lo recorta, **su propio celular** hace el sticker (ffmpeg.wasm), ve una vista previa tipo
chat de WhatsApp, lo envía y **el bot lo publica en un CANAL de WhatsApp** (ya no en grupos).

### Arquitectura
- **Página**: en **Vercel**, proyecto con Root Directory = **`web`**, dominio **https://stickers-con-sonido.vercel.app** (este link NO cambia; es el que va en TikTok y en los stickers).
  Vercel Web Analytics activado (script `/_vercel/insights/script.js`). Ya tuvo 5,800+ visitantes en un día.
- **Bot**: en **Suga** (0.1 CPU, 256 MB, 1 GB disco, volumen en `/data`). Recibe stickers por HTTP (`/api/*`, con CORS abierto) y los publica.
- La página sabe la dirección del bot por la constante **`BOT`** en `web/index.html`. Si `location.origin === BOT`, usa rutas relativas.
- **Página prioritaria (VIP)**: la sirve el propio bot en **`/vip/<VIP_CLAVE>`** (la clave va solo en la variable de entorno `VIP_CLAVE`; el dueño la tiene, NO escribirla en el repo).
  Sus stickers pasan **antes que todos** (`filaVip`) y se mandan al **privado del +1 (779) 303-8227** (`VIP_JID`), no al canal.
  Endpoint `POST /api/vip/sticker` con cabecera `X-Vip: <clave>`. Sin `VIP_CLAVE` queda apagada.

### Archivos
| Archivo | Qué hace |
|---|---|
| `index.js` | Arranca todo: comandos, WhatsApp (código de 8 dígitos con env `NUMERO`), sesión en `SESION_DIR`. Interruptor `APAGADO` = variable de entorno `APAGADO=1`. Ignora 2 grupos. Borra la sesión vieja `/data/sesion_erzabot`. Llama al respaldo de sesión (solo activo en Hugging Face). |
| `lib/web.js` | Servidor HTTP (PORT 8080). Rutas: `/api/info` (estado, canal, contador `hoy`, `enFila`, `enFilaVip`), `/api/sticker` (POST webp+ogg, cabeceras `X-Tam-Sticker`, `X-Segundos`, `X-Cliente`), `/api/vip/sticker`, `/api/estado?id=`, `/ffmpeg/*`, `/vip/<clave>` y estáticos (`/sw.js`, manifest, íconos). Constantes: `CANAL_INVITACION`, `VIP_JID`, `PAUSADO`, `A_LA_VEZ=5`, `LIBERAR_MS=20000`, `MAX_EN_VUELO=10`. Fila en disco (`os.tmpdir()/fila-stickers`). Sin repetidos (sha256) y 1 sticker en fila por persona. Contador diario (`SESION_DIR/contador.json`, día de México). |
| `lib/sticker.js` | `enviarSticker()` sube sticker+audio y manda el mensaje. A un canal (`@newsletter`) va **sin cifrar y sin turno**; a chats normales usa la cola `colaCifrado`. `ponerDatosSticker()` agrega el EXIF. `PAQUETE = '♦️ Erza-Bot-MD ♦️\nhttps://stickers-con-sonido.vercel.app/\n'`, `AUTOR = 'mikelennn'`. (Las funciones de crear stickers en el servidor quedaron sin uso desde que se quitó `#s2`.) |
| `lib/respaldo.js` | Respaldo de la sesión en un dataset privado de Hugging Face (`HF_TOKEN` + `RESPALDO_REPO`). Inactivo si no existen esas variables. Se hizo para Hugging Face, pero **Docker en HF ya es de pago**, así que no se usa. |
| `lib/cache.js` | Rendimiento: caché de grupos/dispositivos, acks rápidos, log `[estado]` cada minuto (CPU, trabas, memoria, http/min). |
| `web/index.html` | La página (ver §2.1). |
| `web/sw.js`, `web/manifest.webmanifest`, `web/icon-*.png` | App instalable (PWA) y notificaciones. |
| `web/ffmpeg/ffmpeg/*.js` | Copia de `@ffmpeg/ffmpeg` 0.12.15 (el worker debe ser del mismo origen). |
| `comandos/main/menu.js`, `ping.js` | `#menu`/`#help` y `#ping`/`#pong`. (`#s2` se borró.) |
| `.github/workflows/huggingface.yml` | Sube el bot a un Space de Hugging Face si existe la variable `HF_SPACE` (no configurada; HF Docker es de pago). Crea el Dockerfile solo al subir (si hubiera Dockerfile en el repo, Suga podría usarlo). |
| `herramientas/videos/` | Scripts de los videos tutoriales (referencia). |
| `deploy/oracle/` | Solo en la rama `oracle` (desactualizada: le faltan todos los cambios de canal/Vercel/VIP). |

### 2.1 La página (`web/index.html`)
- Arriba: título, botón verde **"📢 Únete al canal: ahí llegan los stickers"** (href ya puesto y se actualiza con `d.canal`), aviso **"🚫 Prohibido porno o gore"**, contador **"🔥 Hoy se hicieron N stickers"**, botón **"📲 Instalar como app"** (y texto para iPhone).
- Editor: recorte (esquinas, Auto/Cuadro/Todo), inicio y duración **hasta 20 s**, detección de bordes negros.
- **Detector de porno (NSFWJS 4.3.0 desde jsDelivr, MobileNetV2)**: revisa 5 cuadros; bloquea si un cuadro ≥0.9 (Porn+Hentai) o dos ≥0.6. No detecta gore. Si no carga, deja pasar. Al dueño le funcionó; dijo dejarlo así.
- Botón **"Crear sticker"** → ffmpeg.wasm → **vista previa estilo chat de WhatsApp** (tocar el sticker reproduce el audio) → "↩️ Rehacer" o "✅ Enviar al canal".
- Al enviar: recuadro verde "✅ ¡Listo! Tu sticker se mandará en un momento… 1 y 5 minutos" + botón unirse al canal.
  Luego pregunta `/api/estado` **cada 20 s** y avisa con **notificación** (vía service worker) cuando se publica.
- Estado del bot (`/api/info`): **cada 60 s y solo con la pestaña visible** (antes cada 15 s saturaba el bot).
- Secciones plegables: Cómo funciona, Preguntas frecuentes, Política de privacidad, Contacto (**erzabotmd@gmail.com**).
- Pausa: `<body class="pausado">` muestra "⏸️ Todavía no se pueden hacer stickers… Vuelve en un rato" + botón "Mientras tanto, únete al canal nuevo".
- Técnica ffmpeg.wasm: `@ffmpeg/core` 0.12.10 (jsDelivr, respaldo `BOT/ffmpeg/core`). `MAX_BYTES = 1000*1024`, fps [12,10,8], calidad mínima 35, calibración 3 muestras, `libwebp_anim compression_level 2`, relleno `format=yuva420p,pad=512:512:-1:-1:color=0x00000000`. Audio **opus 32 kbps** (antes 48). Sincronía: video `fps=N:start_time=0`; audio `aresample=async=1:first_pts=0,apad`.
- Android Chrome: copiar el archivo a memoria al elegirlo. El dueño **no quiere** subir fps ni bajar calidad (rechazó 20 fps y bajar a 650 KB).

### 2.2 Detalles técnicos que costó descubrir
- Librería: fork **`@itsliaaa/baileys` ^0.5.6**. Para canales: `newsletterMetadata('invite', código)`; `prepareWAMessageMedia(…, { upload, jid })` con el jid del canal sube **sin cifrar**. El campo de rol del bot en el canal sale "?" y el aviso "el bot NO es administrador" es **falso** (sí publica). El número del bot debe ser **administrador del canal**.
- **Sticker con sonido** = `stickerMessage` con `isAnimated: true` y un `audioMessage` embebido. (`audioStickerMessage` NO se ve.)
- **EXIF** del WebP: chunk EXIF (TIFF, tag 0x5741, JSON `sticker-pack-name`/`sticker-pack-publisher`).
- Mensaje interactivo con imagen: `prepareWAMessageMedia` + `generateWAMessageFromContent`, `imageMessage` del header SIN caption.
- Compartir un sticker desde una página web NO funciona (llega como imagen, sin sonido): el sonido solo lo puede mandar una cuenta conectada (el bot).

## 3. Dónde corre: Suga

- **Cuenta vieja BANEADA** (proyecto `130d1362-…`, entorno `cd0ab690-29f8-48bf-9ed6-9ef02219bbd4`, contenedor `or81eiv6z8c6`, URL `or81eiv6z8c6-production-x4lcttoj.us-central1.suga.run`). Ya no sirve.
- **Configuración para el proyecto nuevo** (cuenta nueva):
  - Repo GitHub **mikelennnn/Bot**, rama **main**, build railpacks, **auto build on push**.
  - Contenedor: puerto **8080** con **HTTPS público**; volumen **1 GB en `/data`**.
  - Variables: `NUMERO=573169728262`, `SESION_DIR=/data/sesion_erzabot_co`, `VIP_CLAVE=<la clave que tiene el dueño>`.
  - Cambios de variables requieren que el dueño dé clic en **Deploy** (desde el celular a veces no se aplica a la primera: verificar con `get_environment` → `lastDeployment`).
- Herramientas MCP de Suga: `get_logs`, `get_metrics`, `get_events`, `get_environment`, `set_env_variable`, `get_deployment`… Si no cargan, el dueño debe reconectar el conector y abrir sesión nueva.
- **Límite real de Suga gratis: el internet** (~2–3 Mbps de subida). Con mucha gente sale ~26–43 stickers/min y se hace fila de 100–240.
  El CPU (0.1) también se satura si la página pregunta mucho. Ya se hizo: fila continua (5 a la vez, no espera al lento, libera lugar a los 20 s), menos consultas de la página, audio 32 kbps, canal sin cifrado.
- Logs útiles: `[web] sticker recibido/enviado … quedan N`, `[envío] subida Xs`, `[estado] cpu … http N/min`, `Tu código de vinculación: XXXXXXXX` (si se repite cada ~3 min = WhatsApp cerró la sesión).

## 4. WhatsApp: canal, números y baneos

- Los stickers van a un **canal**. Los **grupos** se baneaban (growth-locked) y el **canal** cerrado por **copyright** (audios de TikTok/youtubers, p. ej. "Vete A La Versh").
  Si cierran el canal: el dueño crea otro con el número del bot como admin, me pasa el link, y cambio `CANAL_INVITACION` (bot y botón de la página toman el nuevo solos; también actualizar los href fijos en `web/index.html`).
- Los **números** se caen seguido (detección de cliente no oficial). Para cambiar: `NUMERO` + `SESION_DIR` nuevo (p. ej. `/data/sesion_erzabot_<país>`) → Deploy → leer el código en logs → vincular en el celular (Dispositivos vinculados → Vincular con número).
- Recomendaciones dadas: números reales con historial (no virtuales), canal de respaldo listo, no mandar demasiado rápido.
- Grupos donde el bot no responde: `GDQuWpvGBbWI4JcpNKghzG`, `CpIIZ50p0gsBmyI7FQraBT`. Footer: `© Mikelennn\n© ErzaBot`.

## 5. Decisiones del dueño (no repetir)

- Sí: página en Vercel; solo el link de la página en videos (el canal cambia); vista previa tipo chat; notificación al publicarse; app instalable; contador diario; detector de porno; página prioritaria; aviso "1–5 minutos"; quitar sección de pago/transferencia; quitar `#s2`.
- No: monetizar (Vercel Hobby es no comercial); `#bloquear`; idiomas EN/PT (lo pidió por error); subir fps/bajar peso; aprobar stickers a mano; mejorar más el detector; stickers sin bot.
- Hugging Face: **Docker es de pago** → no sirve (Gradio/Static no corren el bot). Tampoco sirven GitHub Actions/Colab como servidor (contra sus reglas).

## 6. Mudanza a un servidor más rápido (pendiente)

- **Oracle Cloud Always Free** (2 OCPU/12 GB, internet rápido): el dueño se registró (región Mexico Northeast/Monterrey) pero **rechazó 2 tarjetas** y bloqueó por "demasiadas solicitudes". Reintentar tras 24–48 h, desde computadora, tarjeta de crédito Visa/Mastercard, compras internacionales activadas.
- **IBM LinuxONE Community Cloud** (https://linuxone.cloud.marist.edu): gratis 120 días, sin tarjeta, procesador **s390x**. Registro enviado; esperando correo de aprobación. Para correrlo: quitar `ffmpeg-static` (no existe para s390x y ya no se usa), Node 22 s390x, y exponer el bot (Cloudflare Tunnel no tiene binario s390x oficial; ver si se pueden abrir puertos o compilar cloudflared). Se conectaría por SSH desde el celular (Termius/JuiceSSH).
- Otras opciones explicadas: Hetzner (~€4/mes), PC en casa + Cloudflare Tunnel, Azure for Students.
- Al mudar: actualizar `BOT` en la página, apagar el otro servidor (`APAGADO=1`) para no mandar doble, vincular el número.
- Idea pendiente de probar: que el navegador suba el sticker directo a los servidores de WhatsApp (el bot solo publica) — eliminaría el cuello de botella de internet; falta probar si WhatsApp permite CORS.

## 7. Videos tutoriales para TikTok

- Herramientas: ffmpeg estático de npm (`ffmpeg-static`, sin `drawtext`; usar Pillow + subtítulos ASS), fuentes Inter (`/usr/share/fonts/opentype/inter`).
  ElevenLabs: el dueño prefiere **generar él la voz** y mandarme el MP3; yo le paso el guion. Partir el audio por silencios (`silencedetect`).
- Estilos hechos: v1 subtítulos; v2 zooms; v3 celular fondo rojo; v4 cuaderno (no le gustó); v5 WhatsApp; v6 **neón rojo con cuadros** (le gustó); v7 "Paso X de 4"; v8 historia de Instagram; video del canal (voz Marcos); video de la página con 3 puntitos y botón verde resaltados (voz Jessica, estilo neón).
- Reglas: gancho al inicio, aviso al final; link de **la página** y QR al final (no el del canal); censurar barra de dirección con links viejos, la galería del dueño y sus chats/contactos; decir que el link está en el perfil y en los comentarios; en TikTok explicar tocar **3 puntitos → Abrir en el navegador**.
