# Memoria del proyecto Zazzu (antes Erza-Bot-MD)

> Este archivo es la memoria de Claude para este repo. Léelo completo antes de hacer cualquier cosa.
> El dueño habla **español** (México). Responde siempre en español, claro y sin tecnicismos innecesarios.
> Última actualización: 1 dic 2026 (el dueño abre un chat nuevo: aquí está TODO lo pendiente).

## 0. ESTADO ACTUAL (1 dic 2026) — lo primero que hay que saber

### 0.1 Ahora mismo
- **La página de stickers está FUERA DE SERVICIO y el bot en PAUSA** (`PAUSADO=true` en `lib/web.js`, `FUERA_DE_SERVICIO=true` en `web/stickers-con-sonido/index.html`). Muestra un recuadro "Fuera de servicio · Volvemos en HH:MM:SS" (cuenta regresiva hasta `VOLVEMOS`, constante en el script de esa página, en hora UTC; hoy apunta al 30 nov 6:01 pm MX, ya pasó, así que dice "Volvemos en unos momentos"). Al tocar "Elige un video" sale el aviso con el botón del canal.
- **⚠️ SE ABRE SOLO CUANDO EL DUEÑO LO DIGA.** Nunca abrir sola ni por un recordatorio. Para abrir: `PAUSADO=false` y `FUERA_DE_SERVICIO=false` en **un solo push** a `main`. Para cerrar otra vez: ambos a `true` (la fila guardada sigue saliendo). Si pide contador nuevo: cambiar `VOLVEMOS`.
- **El bot NO está vinculado a WhatsApp.** El 30 nov a las 5:32 pm WhatsApp cerró la sesión del +57 316 972 8262 (por el experimento del modo privado, ver 0.3). Desde entonces pide código de vinculación cada ~3 min.
- **Número:** el 30 nov se puso `NUMERO=51955110073` (+51 955 110 073), `SESION_DIR=/data/sesion_erzabot_pe` en Suga (no está confirmado que el dueño diera Deploy). **El 1 dic el dueño pidió cambiar a +52 294 199 2629** → `NUMERO=522941992629` y `SESION_DIR=/data/sesion_erzabot_mx2` (carpeta nueva). **NO se pudo hacer**: el conector de Suga pidió volver a iniciar sesión. **Pendiente: hacerlo en cuanto Suga esté conectado** (`set_env_variable` en el contenedor `jkwpsw8seppd`; luego el dueño da Deploy). Ojo: ese +52 ya fue desconectado/baneado antes; que el dueño confirme que su WhatsApp abre normal.
- **Después de vincular:** pasarle al dueño el código más reciente (`get_logs` con `q: "código de vinculación"`; caduca en ~3 min, dárselo cuando él ya esté en Dispositivos vinculados → Vincular con número de teléfono). Confirmar `✅ Bot conectado` y `canal 1 de stickers listo`. El número del bot tiene que ser **ADMINISTRADOR del canal de stickers** ("Zazzu | Stickers 2"): con el +57 dio **error 401** (no autorizado) y los stickers se descartaban. Con 401 el aviso "NO es administrador" es REAL.
- **Canal de stickers actual:** `0029Vb9MyVDB4hdIr38qm61Y` ("〔💜 Zazzu | Stickers 2 💜〕") en `lib/web.js` (`CANAL_INVITACION`), los 3 `href` de la página de stickers, `comandos/main/menu.js` y `ping.js`. El anterior (`0029VbEKSqQG3R3pJQIPRx01`) se dejó de usar el 30 nov. Ya cerraron/banearon varios canales.
- **Canal GENERAL de Zazzu** (novedades; NO es el de stickers, el bot no lo usa): `https://whatsapp.com/channel/0029Vb9LZ2oI7Be6h4ymOw3V` (botón verde del inicio y página de contacto). Su descripción ya se le dio al dueño (lleva el link del canal de stickers y `https://soyzazzu.vercel.app/`): si cambia el canal de stickers, avisarle que la actualice.
- **Fila:** se vació el 30 nov (`TANDA_FILA='2026-11-30b'` en `lib/web.js`). Para vaciarla otra vez: cambia ese texto y haz push.

### 0.2 Pendientes (en orden)
1. Cambiar `NUMERO`/`SESION_DIR` al +52 294 199 2629 (arriba) → Deploy → vincular → hacerlo admin del canal → confirmar en logs.
2. **`#menu` y `#ping` todavía dicen "ErzaBot" y usan ♦️**: propuesta ya mostrada al dueño, **esperando su sí**: pie `© Mikelennn\n© Zazzu`, botón `💜 CANAL`, título `〔 💜 𝐌𝐀𝐈𝐍 〕`. Subirlo junto con otro push (cada push reinicia el bot).
3. Correo de contacto sigue `erzabotmd@gmail.com` (en `web/contacto/index.html`): cambiar cuando el dueño cree uno de Zazzu.
4. Abrir la página **cuando el dueño diga**.
5. Dominio propio `soyzazzu.com` (revisado libre por DNS el 30 nov; `zazzu.com`/`zazzu.app` ocupados) + Vercel Pro para monetizar. `stickers-con-sonido.vercel.app` se queda igual (está en TikTok y en stickers viejos).
6. Más herramientas en el inicio (§8).
- El recordatorio programado del 1 dic 7 am ya se disparó (sus tareas ya estaban hechas o ya no aplican).

### 0.3 Lo que pasó el 29–30 nov (resumen)
- **Marca nueva "Zazzu"** (se dice "sá-su"). Mascota morada con audífonos; `web/logo.png`, íconos `web/icon-192.png`/`icon-512.png`; colores morado #8f2cff, rosa #ff4fc3, amarillo #ffd23f. Canal de stickers con nombre `〔💜 𝐙𝐚𝐳𝐳𝐮 | 𝐒𝐭𝐢𝐜𝐤𝐞𝐫𝐬 𝐜𝐨𝐧 𝐬𝐨𝐧𝐢𝐝𝐨 💜〕` y luego "Zazzu | Stickers 2".
- **Paquete de los stickers:** `💜 Zazzu 💜` + `https://soyzazzu.vercel.app/` + autor `Mikelennn` (`lib/sticker.js` y copia `PAQUETE_WEB` en la página).
- **Estructura de la web** (Vercel, Root Directory `web`): `web/index.html` = **INICIO** profesional SIN emojis (encabezado con ícono, título, botón verde al canal general, tarjeta "Stickers con sonido" con portada `web/img/stickers-con-sonido.jpg?v=2` —gatitos/ardilla, sin personajes con derechos—, tarjeta "Pronto más herramientas", pie con Privacidad/Contacto). **Página de stickers** en `web/stickers-con-sonido/index.html` (URL `/stickers-con-sonido`, SIN logo grande, título de texto y "‹ Inicio"). `/privacidad` y `/contacto` son páginas aparte. `web/vercel.json` redirige `stickers-con-sonido.vercel.app/` → `/stickers-con-sonido`. `soyzazzu.vercel.app` es dominio extra en Vercel. La ruta VIP del bot sirve la página de stickers.
- **Detector de porno:** 16 cuadros, bloquea si 1 cuadro ≥ **25%** (el dueño lo bajó de 45 → 35 → 25).
- **Vercel Web Analytics** activado (las páginas llevan `/_vercel/insights/script.js`).
- **Fila larga con el bot abierto:** llegó a ~410 stickers en espera (~26 min) con 1 canal (16/min). Se le ofreció al dueño: 2º canal (~31/min), limitar entrada, o dejarlo. No eligió.
- **MODO PRIVADO (probado y REVERTIDO):** stickers al privado de cada persona (número con país, subida cifrada `/mms/image`+`/mms/audio`, 75/min, el bot borraba el chat). Funcionó técnicamente, pero **WhatsApp cerró la sesión del bot al minuto**. Código en el commit `6aa2c3b` (revertido). **No volver a activarlo sin advertir del baneo.**
- **Video tutorial TikTok** (40 s, voz del dueño hecha en ElevenLabs): flujo TikTok → página → **primero unirse al canal general** → de ahí al canal de stickers → descripción → link → hacer el sticker. Se tapó el "admin" del canal con un botón "Seguir", se censuraron chats, galería y panel de stickers. Script de edición: Python + ffmpeg cuadro por cuadro (Pillow). La cuota de ElevenLabs está agotada (no se pudo transcribir).

### 0.4 Datos fijos
- **Suga** (cuenta `mikelbarrientos16@gmail.com`, org `erzablt`): proyecto `Bot-meaningful-cuckoo`. Ids: org `KLfkYpLq1eSISaz6rWJ6pp5X2XkPB84s`, proyecto `8230b951-95aa-4797-a4eb-126a48afea6e`, entorno `production` `f735626c-22df-4455-abb4-6e3f547be7f0`, contenedor `bot` `jkwpsw8seppd`, volumen `data` `dm52jtvnk18b` (1 GB en `/data`). URL pública del bot: `https://jkwpsw8seppd-production-8cq97vw7.us-central1.suga.run` (constante `BOT` en la página de stickers). Variables: `NUMERO`, `SESION_DIR`. Sin `VIP_CLAVE` → VIP apagada. Memoria 256 MiB, CPU 0.1.
- **Números usados:** +52 294 199 2629 (desconectado antes; el dueño lo quiere usar otra vez), +1 207 464 5686, +58 424 511 6313, +51 902 466 542, +57 316 972 8262 (sesión cerrada 30 nov), +51 955 110 073 (puesto 30 nov, sin confirmar). +1 (779) 303-8227 es el del VIP. Tener siempre un número de respaldo.
- **Vercel:** cuenta nueva del dueño; tope de 100 despliegues por día del plan gratis (§1).

## 1. Cómo trabajar con el dueño (muy importante)

- **Quiere los cambios en `main` y subidos ya** ("súbelo ya"). Suga construye solo al hacer push a `main`; Vercel también.
- **Cada push a `main` REINICIA el bot en Suga** (aunque solo cambie la página). La fila de los stickers de **subida directa se guarda en disco y se recupera**; la fila del método viejo (`/api/sticker`) y la de la página VIP sí se pierden. Junta cambios en un solo push.
- **Vercel gratis: máx. 100 despliegues por día.** Cada push a `main` despliega; **también cada push a una rama** (previews). Hoy se llegó al tope (además había 3 proyectos de Vercel conectados al mismo repo). **No subas a la rama `claude/conector-suga-conexion-fedxjg`** salvo que un hook lo pida, y junta cambios. Los hooks del entorno piden "commit y push" de lo pendiente.
- **No hagas cambios que no pidió.** Se molesta ("nunca te dije que lo hagas"). Ej.: un comando `#bloquear` sin pedirlo. Ofrece opciones, recomienda una, y espera. Si hay duda entre opciones (ej. qué umbral bajar), pregunta.
- Cuando dice "dime por qué pasa antes de cambiarlo", explica primero y espera.
- Muchas veces prueba algo y luego pide **revertir** ("déjalo como estaba"): hazlo sin discutir.
- Se equivoca de número de opción a veces: confirma si hay duda. Escribe rápido y con faltas; interprétalo con criterio.
- Cuando pide "revisa el ritmo/promedio por minuto": lee los logs `[canal N] últimos 30 s: X publicados, Y rechazados…` y suma por minuto (dos ventanas de 30 s). Si lo contradice con datos que él ve, **revisa los logs de nuevo antes de discutir** (varias veces tuvo razón).
- Seguridad: **nunca** pidas ni pegues API keys en el chat. Para credenciales usa el formulario seguro. Desde el **celular no puede aprobar** permisos de "create environment".
- No metas identificadores de modelo en commits/código. `rm -f package-lock.json` antes de commitear si hiciste `npm install`.
- Desde mi entorno **no se puede abrir** WhatsApp, jsDelivr, Vercel ni las URLs de Suga (proxy). Prueba con **Playwright** (ya instalado) usando rutas simuladas (`page.route`) y simulaciones en Node con módulos falsos.

## 2. Qué es el proyecto

Bot de WhatsApp (Baileys) + **página web para hacer stickers con sonido**. La gente entra a la página, elige un video, lo recorta, **su propio celular** hace el sticker (ffmpeg.wasm), ve una vista previa tipo chat de WhatsApp, lo envía y **se publica en un CANAL de WhatsApp**.

### Cómo se manda un sticker (flujo actual, muy importante)
1. **Subida directa:** la página pide permiso (`POST /api/directo/permiso`, devuelve host y auth de la cuenta del bot), pone el EXIF (nombre del paquete/autor) en el WebP, calcula el SHA-256 y **sube sticker y audio directo a WhatsApp** (`/newsletter/newsletter-sticker` y `/newsletter/newsletter-audio`; CORS lo permite). Reintenta hasta 6 veces pidiendo permiso nuevo.
2. La página avisa al bot (`POST /api/directo/publicar`, JSON con url/directPath/sha256/length de cada archivo). El bot valida (solo hosts `*.whatsapp.net`), **mete el sticker a la fila del canal, la guarda en disco** (`SESION_DIR/cola_canal_N.json`) y contesta con `{id, canal:{delante, minutos…}}`.
3. **Cola por canal** (`crearColaCanal` en `lib/web.js`): **1 sticker cada 3.75 s = 16 por minuto**, en orden estricto; cada sticker espera el aviso (ack) de WhatsApp; con error **429** se **reintenta el mismo** (mensaje nuevo) en el siguiente turno; otros errores: tras 6 se descarta; si en 10 min (desde su primer intento) no sale, se avisa error. Sin aviso en 10 s se da por aceptado. Al reiniciar el bot se recuperan los stickers de la fila (solo los del mismo canal: se guarda `invitacion`, y de la misma `TANDA_FILA`). **Para vaciar la fila a propósito:** cambia el texto de `TANDA_FILA` en `lib/web.js` y haz push (se usó el 30 nov, valor `2026-11-30b`).
4. **La página vigila:** cada 10 s pregunta `/api/estado?id=`. Si el sticker se perdió (404) o falló, **lo vuelve a mandar sola** (hasta 8 veces) porque lo tiene en el celular. Sin duplicados: el bot repite id si llega el mismo sticker (huella `d:`+sha). Si la subida directa no se puede, usa el **método viejo** (`POST /api/sticker`, el bot sube con su internet) y sigue intentando ~40 rondas.
5. El texto de espera usa la fila real: "Van N antes que tú: llega en unos M minutos".
- **VIP** (`/vip/<VIP_CLAVE>`, `POST /api/vip/sticker`, privado del +1 (779) 303-8227) usa siempre el método viejo. Hoy apagada (sin `VIP_CLAVE`).
- Solo **1 sticker en la fila por persona** (`X-Cliente`); contador diario en `SESION_DIR/contador.json` (día de México).

### Archivos
| Archivo | Qué hace |
|---|---|
| `index.js` | Arranca todo: comandos, WhatsApp (código de 8 dígitos con env `NUMERO`), sesión en `SESION_DIR`. `APAGADO=1` = bot apagado. Ignora 2 grupos. Tiene `process.on('uncaughtException'/'unhandledRejection')` (anota y sigue; ojo: un error raro puede dejar el bot "vivo pero roto" y a veces solo se arregla reiniciándolo). |
| `lib/web.js` | Servidor HTTP (8080): `/api/info`, `/api/estado`, `/api/directo/permiso`, `/api/directo/publicar`, `/api/sticker`, `/api/vip/sticker`, `/ffmpeg/*`, estáticos. Constantes: `CANAL_INVITACION`, `CODIGOS_CANALES`, `PAUSADO`, `INTERVALO_MS=3750`, `A_LA_VEZ=5` (método viejo), `VIP_JID`. Maneja **varios canales** (`canales[]`, `elegirCanal()` reparte 1,2,1,2…) aunque hoy hay uno. |
| `lib/sticker.js` | `enviarSticker()` (método viejo: el bot sube y manda), `ponerDatosSticker()` (EXIF). |
| `lib/cache.js` | Rendimiento + log `[estado]` cada minuto. `lib/respaldo.js`: respaldo HF (no se usa). |
| `web/index.html` | INICIO de Zazzu. La página de stickers está en `web/stickers-con-sonido/index.html` (ver §2.1). `web/sw.js` + manifest + íconos: app instalable y notificaciones (no cachea la página). |
| `comandos/main/menu.js`, `ping.js` | `#menu` y `#ping` (llevan el link del canal). |

### 2.1 La página de stickers (`web/stickers-con-sonido/index.html`)
- Arriba: botón verde del canal, "Prohibido porno o gore", contador del día, "Instalar como app". Editor: recorte, inicio y duración hasta 20 s. Vista previa estilo WhatsApp → "Enviar". Secciones plegables (cómo funciona, preguntas); privacidad y contacto están en `/privacidad` y `/contacto`.
- **Detector de porno (NSFWJS 4.3.0, modelo `MobileNetV2Mid`)**: revisa **16 cuadros**; **bloquea si 1 cuadro tiene ≥25%** de porn+hentai (`CUADROS`, línea `malo >= 0.25`). No detecta gore; si no carga, deja pasar. Pruebas: una imagen sexual con ropa salió 1% en `Mid` y 44% en `MobileNetV2` (el nivel 1 la veía más) → **el detector falla con escenas sexuales con ropa**; `InceptionV3` (29 MB) no llegó a cargar en las pruebas ("Variable … already registered" al cargarlo después de otro modelo). El modo prueba con puntuaciones se quitó (está en el historial de git: commits "Modo prueba…").
- Técnica ffmpeg.wasm: `@ffmpeg/core` 0.12.10 (jsDelivr, respaldo `BOT/ffmpeg/core`), `MAX_BYTES = 1000*1024`, fps [12,10,8], calidad mínima 35, audio opus 32 kbps. El dueño **no quiere** subir fps ni bajar calidad.
- Pausa: `FUERA_DE_SERVICIO=true` en la página (recuadro con cuenta regresiva `VOLVEMOS` + aviso al tocar "Elige un video") + `PAUSADO=true` en el bot. (Los estilos viejos `noche`/`pausado` ya no existen.)

### 2.2 Detalles técnicos que costó descubrir
- Librería: fork **`@itsliaaa/baileys` ^0.5.6**. Canales: `newsletterMetadata('invite', código)`. **Un canal NO avisa al enviar si rechazó el mensaje**: hay que escuchar `ws.on('CB:ack,class:message')` (error `429` = demasiado rápido). `refreshMediaConn(false)` da host/auth para subir.
- **Sticker con sonido** = `stickerMessage` con `isAnimated: true` y un `audioMessage` embebido (con url/directPath/fileSha256/fileLength). En canales los archivos van **sin cifrar**.
- **Límite de WhatsApp medido: ~16 mensajes por minuto POR CANAL** (7–9 aceptados cada 30 s). No es por número ni por servidor: con 2 canales a la vez se midieron **~31 por minuto sin rechazos**. Mandar más rápido (30–60/min) solo genera rechazos 429 (y probablemente contribuyó a que baneen canales).
- Otro cuello fue el **internet de subida de Suga (~3 Mbps)** con el método viejo: subidas de 40–180 s. La subida directa desde el celular lo quitó.
- EXIF del WebP: chunk EXIF (TIFF, tag 0x5741, JSON `sticker-pack-name`/`sticker-pack-publisher`). `PAQUETE = '💜 Zazzu 💜\nhttps://soyzazzu.vercel.app/\n'`, `AUTOR = 'Mikelennn'` (en `lib/sticker.js` y copia en la página).
- Compartir un sticker desde una página web NO funciona (llega sin sonido): el sonido solo lo manda una cuenta conectada.

## 3. Dónde corre: Suga

- Repo **mikelennnn/Bot**, rama **main**, build railpacks, **auto build on push**. Contenedor: puerto **8080** con **HTTPS público** (se añade con `update_container` `networkingPublic: {https:[{port:8080}]}`), volumen 1 GB en `/data`.
- Cambios de variables/recursos/red son **borrador** hasta que el dueño da clic en **Deploy** (el conector `update_build_repository`, `set_env_variable`, `set_scaling`, etc. no despliegan).
- Herramientas MCP de Suga: `get_logs` (acepta `q` para filtrar), `get_environment`, `get_draft`, `get_capacity`, `set_env_variable`, `update_container`, `set_scaling`…
- Logs útiles: `[canal N] últimos 30 s: X publicados, Y rechazados, en cola Z` (el ritmo real), `[web] sticker DIRECTO recibido (… KB) → canal N, delante: X`, `[estado] cpu … memoria … http N/min`, `Tu código de vinculación: XXXXXXXX` (si se repite cada ~3 min = WhatsApp cerró la sesión).
- Plan gratis: CPU 0.1, memoria máx. 256 MiB, 1 GB disco, 1 proyecto. Cuenta vieja baneada (no sirve). Hubo una **segunda cuenta de Suga** (`mikelennn`) con un segundo bot de prueba: se **borró** (el reparto entre dos bots no ayudó: el límite es por canal).

## 4. WhatsApp: canal, números y baneos

- Si cierran el canal: el dueño crea otro con el número del bot como **administrador** y me pasa el link. Cambiar el código `0029V…` en: `lib/web.js` (`CANAL_INVITACION`), `web/stickers-con-sonido/index.html` (los 3 `href` fijos: `canalArriba`, `canalListo`, `canalPausa`), `comandos/main/menu.js` y `comandos/main/ping.js`. (La fila guardada del canal viejo se descarta sola al arrancar; las páginas abiertas reenvían sus stickers solas.)
- Los **números** se caen seguido (cliente no oficial). Para cambiar: `NUMERO` + `SESION_DIR` nuevo → Deploy → leer el código en logs → vincular en el celular.
- Recomendaciones dadas: números reales con historial, canal de respaldo listo, **no mandar demasiado rápido** (máx. 16/min por canal).
- Grupos donde el bot no responde: `GDQuWpvGBbWI4JcpNKghzG`, `CpIIZ50p0gsBmyI7FQraBT`. Footer: `© Mikelennn\n© ErzaBot`.

## 5. Decisiones del dueño (no repetir)

- Sí: página en Vercel; solo el link de la página en videos (el canal cambia); vista previa tipo chat; notificación al publicarse; app instalable; contador diario; detector de porno (más estricto: 16 cuadros, 25%); subida directa desde el celular; quitar `#s2`; página prioritaria VIP (hoy apagada).
- No: `#bloquear`; idiomas EN/PT; subir fps/bajar peso; aprobar stickers a mano; stickers sin bot; segundo bot (se probó y se borró); **por ahora** un solo canal (la prueba de 2 canales con ruleta de reparto funcionó, ~31/min, y se quitó por el baneo: si se vuelve a pedir, el bot ya soporta varios en `CODIGOS_CANALES`; la ruleta está en el historial de git).
- Monetizar: **antes NO**; ahora el dueño **planea** dominio propio + Vercel Pro para monetizar. Ya se explicó que Vercel Hobby es solo no comercial, que AdSense pide dominio propio y contenido (y los audios ajenos/ derechos de autor y el bot no oficial son riesgos), y alternativas (donaciones, pagar por saltar fila, patrocinios).
- Hugging Face Docker es de pago; GitHub Actions/Colab no sirven de servidor.

## 6. Mudanza a un servidor más rápido (opcional)

- Oracle Cloud Always Free (rechazó 2 tarjetas), IBM LinuxONE (s390x, pendiente), Hetzner (~€4/mes), PC en casa + Cloudflare Tunnel, Azure for Students. Ya no es urgente. Al mudar: actualizar `BOT` en la página, apagar el otro servidor (`APAGADO=1`), vincular el número.

## 7. Videos tutoriales para TikTok

- Herramientas: ffmpeg estático de npm (`ffmpeg-static`, sin `drawtext`; usar Pillow + subtítulos ASS), fuentes Inter. ElevenLabs: el dueño prefiere **generar él la voz** y mandarme el MP3. Estilos hechos: v1–v8, video del canal, video de la página (neón rojo con cuadros le gustó).
- Reglas: gancho al inicio, aviso al final; link de **la página** y QR al final (no el del canal); censurar barra de dirección con links viejos, galería y chats; decir que el link está en el perfil y comentarios; en TikTok explicar **3 puntitos → Abrir en el navegador**.

## 8. Ideas pendientes (el dueño quiere que la página sea de "muchas cosas")

Para atraer más visitas y hacer videos de promoción, herramientas nuevas que corren en el celular (mismo ffmpeg.wasm, no cargan al bot): **menú de herramientas**; **dividir video para estados de WhatsApp (30 s)**; **enlace wa.me con QR**; **comprimir video para WhatsApp**; **video a audio / nota de voz / tono de llamada**; **foto + audio → sticker con sonido**; sticker de foto (con texto/emoji); quitar fondo (modelo ~40 MB); meme con texto; video a GIF; letras bonitas; foto de perfil circular. Mi recomendación dada: empezar con el menú + dividir video + wa.me + video a audio/tono, en un solo push. Cada herramienta con su propia página y texto para Google. No recomendado: bajar videos de TikTok/YouTube o quitar marcas de agua. Otras mejoras: tutorial de primera vez, barra de avance en la revisión, vista previa al compartir (Open Graph), botón compartir, "Mis stickers", reportar sticker, aviso configurable desde el bot.
