# Memoria del proyecto Erza-Bot-MD

> Este archivo es la memoria de Claude para este repo. Léelo completo antes de hacer cualquier cosa.
> El dueño habla **español** (México). Responde siempre en español, claro y sin tecnicismos innecesarios.
> Última actualización: 29–30 nov 2026.

## 0. ESTADO ACTUAL (lo primero que hay que saber)

- **30 nov (noche): MODO PRIVADO (experimento del dueño).** Los stickers ya NO van al canal: van al **privado de cada persona**. Al tocar "Enviar a mi WhatsApp" sale una ventana para elegir **país** (218 países, se adivina por zona horaria/idioma; se recuerda en `localStorage` `zazzu_numero`) y poner **su número bien**. El celular sube el sticker y el audio **CIFRADOS** (HKDF "WhatsApp Image/Audio Keys", AES-CBC + HMAC 10 bytes, a `/mms/image` y `/mms/audio`) y manda al bot `numero` + `mediaKey`/`encSha256`/`sha256`. El bot revisa el número con `onWhatsApp` (422 si no tiene WhatsApp → la página vuelve a pedirlo), lo mete a `colaPrivada` (**75 por minuto**, uno cada 800 ms, `PRIVADO_POR_MINUTO` en `lib/web.js`, guardada en `SESION_DIR/cola_privado.json`), lo manda con `relayMessage` y **4 s después borra el chat del lado del bot** (`chatModify({delete:true,…})`; la persona conserva el sticker). 1 sticker en fila por número y por persona. Respaldo: método viejo con cabecera `X-Numero` (el bot sube cifrado con su internet). Logs `[privado] …` con el número tapado (`52******4567`) y resumen cada 30 s. Privacidad actualizada (pedimos el número). El canal de stickers sigue en el código (si no llega `numero`, va al canal).

- **30 nov: ESTRUCTURA NUEVA DE LA PÁGINA.** `web/index.html` ahora es el **INICIO de Zazzu** (estilo profesional, SIN emojis; arriba lleva un botón verde grande al **canal GENERAL de Zazzu** `https://whatsapp.com/channel/0029Vb9LZ2oI7Be6h4ymOw3V` (novedades y herramientas nuevas; **NO es el canal de stickers** y NO va en `CANAL_INVITACION`; el bot no lo usa): encabezado con el ícono, título, tarjeta "Stickers con sonido" con imagen de portada `web/img/stickers-con-sonido.jpg` (120 px, la dio el dueño) y tarjeta "Pronto más herramientas"). La página de stickers ya NO lleva el logo grande (solo el título de texto "Stickers con sonido" y un enlace "‹ Inicio"); el dueño dijo que con el logo "se veía muy mal". **La página de hacer stickers (la de siempre) se movió a `web/stickers-con-sonido/index.html`** (URL `/stickers-con-sonido`; todo lo que dice `web/index.html` en este archivo sobre el editor/`FUERA_DE_SERVICIO`/los 3 `href` del canal ahora es ESA ruta; el inicio solo lleva el canal general). `web/vercel.json` redirige `stickers-con-sonido.vercel.app/` → `/stickers-con-sonido` (el link viejo de TikTok y stickers ya enviados sigue abriendo directo la página de stickers). `soyzazzu.vercel.app/` = inicio. La ruta VIP del bot (`lib/web.js`) sirve la página nueva. Herramientas nuevas (§8) = una carpeta por herramienta + una tarjeta en el inicio. **Páginas aparte:** `/privacidad` (`web/privacidad/index.html`) y `/contacto` (`web/contacto/index.html`), mismo estilo que el inicio; enlazadas en el pie del inicio y de la página de stickers (ahí ya NO están como secciones plegables). El correo de contacto (erzabotmd@gmail.com) ahora está en `web/contacto/index.html`.

- **30 nov: NUEVA MARCA "Zazzu"** (se dice "sá-su"; mascota morada con audífonos; logo en `web/logo.png`, íconos `web/icon-192.png`/`icon-512.png`; colores morado #8f2cff, rosa #ff4fc3, amarillo #ffd23f). **ENCENDIDO otra vez el 30 nov en la noche (modo privado)**: `PAUSADO=false`, `FUERA_DE_SERVICIO=false`. Para apagar con **cuenta regresiva** hasta `VOLVEMOS` (constante en el script de la página, hora UTC; hoy `2026-12-01T00:01:00Z` = 6:01 pm MX). Al llegar a cero dice "Volvemos en unos momentos" y **NO abre sola**: el dueño pidió abrir solo cuando él lo diga. Para abrir: `PAUSADO=false` y `FUERA_DE_SERVICIO=false` en un solo push. Para apagar (sin perder la fila guardada): ambos a `true`. Detector 16 cuadros / 25% (bajado de 35% el 30 nov). Antes: la página estaba abierta con el estilo nuevo, pero con `FUERA_DE_SERVICIO = true` (en el `<script>` de `web/index.html`): al tocar "Elige un video" sale el aviso "Fuera de servicio" + botón del canal. El bot sigue con `PAUSADO = true`. **Para abrir de verdad:** `FUERA_DE_SERVICIO = false` en la página y `PAUSADO = false` en `lib/web.js`, en un solo push. **Hecho 30 nov:** el paquete de los stickers ya dice `💜 Zazzu 💜` + `https://soyzazzu.vercel.app/` + autor `Mikelennn` (el dueño añade `soyzazzu.vercel.app` como dominio EXTRA en Vercel, sin quitar `stickers-con-sonido.vercel.app`; luego comprará `soyzazzu.com`). **Pendiente (1 dic, 7:00 am México, hay recordatorio):** `#menu`/`#ping` (nombre y link nuevo), y el correo de contacto (sigue erzabotmd@gmail.com). Canal: nombre nuevo `〔💜 𝐙𝐚𝐳𝐳𝐮 | 𝐒𝐭𝐢𝐜𝐤𝐞𝐫𝐬 𝐜𝐨𝐧 𝐬𝐨𝐧𝐢𝐝𝐨 💜〕` (lo cambia el dueño en WhatsApp). Dominio nuevo: `soyzazzu.vercel.app` ahora y `soyzazzu.com` después (revisado libre por DNS el 30 nov, sin garantía; zazzu.com y zazzu.app están ocupados).

- **La página y el bot están CERRADOS temporalmente (pausa nocturna del 29 nov).** Hay que **abrirlos MAÑANA TEMPRANO (30 nov)**.
  Para abrir, ver **§0.1 "Cómo quitar la pausa"** (dos cambios + un solo push).
- La página cerrada muestra: "Fuera de servicio — Abrimos mañana temprano" y solo el botón verde de unirse al canal.
  Los stickers que ya estaban en la fila siguen saliendo al canal (la fila de cada canal se guarda en disco).
- **Número del bot: +57 316 972 8262** (`NUMERO=573169728262`, sesión en `/data/sesion_erzabot_co`). WhatsApp ya desconectó/baneó antes: +52 294 199 2629, +1 207 464 5686, +58 424 511 6313, (+51 902 466 542 se usó poco). El +1 (779) 303-8227 es el del VIP (y se probó como segundo bot; ya no se usa así). Tener siempre un número de respaldo.
- **Canal actual: `0029Vb9MyVDB4hdIr38qm61Y`** (`CANAL_INVITACION` en `lib/web.js`; también menú, ping y los 3 href de la página). Ya cerraron/banearon **5 canales** (copyright de audios de TikTok y, probablemente, mandar demasiado rápido). **El número del bot debe ser ADMINISTRADOR del canal** (el log dice "el bot es: ?", es normal; el aviso "NO es administrador" es falso).
- **Suga (cuenta `mikelbarrientos16@gmail.com`, org `erzablt`)**: proyecto `Bot-meaningful-cuckoo`. Ids: org `KLfkYpLq1eSISaz6rWJ6pp5X2XkPB84s`, proyecto `8230b951-95aa-4797-a4eb-126a48afea6e`, entorno `production` `f735626c-22df-4455-abb4-6e3f547be7f0`, contenedor `bot` `jkwpsw8seppd`, volumen `data` `dm52jtvnk18b` (1 GB en `/data`).
  URL pública del bot: `https://jkwpsw8seppd-production-8cq97vw7.us-central1.suga.run` (constante `BOT` en `web/index.html`). Variables: `NUMERO`, `SESION_DIR`. **Sin `VIP_CLAVE`** → la página VIP está apagada.
  Memoria: se puso **256 MiB (máximo del plan gratis) solo en el borrador**; confirmar que el dueño dio **Deploy** (`get_environment` → `lastDeployment`). CPU 0.1.
- **Vercel Web Analytics**: el dueño lo activó el 30 nov en la cuenta nueva. Las páginas ya llevan el script `/_vercel/insights/script.js` (inicio y stickers). Tras activarlo hace falta **un despliegue nuevo** para que cuente visitas (Redeploy en Vercel no reinicia el bot; un push sí).
- **Vercel**: el dueño **cambió de cuenta** y creó el proyecto con el mismo nombre; el dominio **https://stickers-con-sonido.vercel.app** sigue igual (es el que está en TikTok y dentro de stickers ya enviados). Root Directory = `web`. Ojo con el **tope de 100 despliegues por día del plan gratis** (ver §1).
- **Nombre y futuro de la página:** el dueño quiere **quitar "Erza"** (ya no será "un bot") y llamarla con un nombre profesional con personalidad. Plan: **comprar dominio propio + Vercel Pro** y monetizar. Ideas dadas: Axo, Zas, Chambea, Chiripa, Garabato, Trucazo, Chispa, Kitly, Toolio… (sin elegir). Hosting alternativo que permite monetizar gratis: Cloudflare Pages. Pendiente: nombre, dominio, y **ampliar la página con más herramientas** (ver §8).
- **Pendiente: mudarse a un servidor con más internet** (§6) ya no es urgente porque la subida directa quitó el cuello de botella.

### 0.1 Cómo quitar la pausa (MAÑANA TEMPRANO)

Son **dos cambios** y **un solo push a `main`** (el push reinicia el bot; la fila guardada en disco se conserva):
1. **`web/index.html`**: en la etiqueta `<body class="pausado noche">` quita las clases → `<body>`.
   (Si quieres, también borra el bloque `<div class="pausa">…</div>` o déjalo: sin la clase `pausado` queda oculto.)
2. **`lib/web.js`** (línea ~29): `const PAUSADO = true` → `const PAUSADO = false`.
3. Commit y `git push origin main` (Vercel y Suga construyen solos; no hace falta Deploy en Suga).
4. **Comprobar** (1–2 min después):
   - `https://<BOT>/api/info` debe decir `"conectado":true`.
   - Logs de Suga: `✅ Bot conectado` y `canal 1 de stickers listo`. Si pide código de vinculación (`Tu código de vinculación: XXXXXXXX`), el dueño lo escribe en el celular (WhatsApp → Dispositivos vinculados → Vincular con número).
   - Abrir la página en el celular (cerrar la pestaña y volver a abrir; el navegador a veces guarda la vieja) y mandar un sticker de prueba.
5. Si el canal fue cerrado otra vez: el dueño crea uno nuevo con el número del bot como **administrador**, me pasa el link y se cambia el código en los 4 lugares (§4).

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

### 2.1 La página (`web/index.html`)
- Arriba: botón verde del canal, "Prohibido porno o gore", contador del día, "Instalar como app". Editor: recorte, inicio y duración hasta 20 s. Vista previa estilo WhatsApp → "Enviar". Secciones plegables (cómo funciona, preguntas, privacidad, contacto `erzabotmd@gmail.com`).
- **Detector de porno (NSFWJS 4.3.0, modelo `MobileNetV2Mid`)**: revisa **16 cuadros**; **bloquea si 1 cuadro tiene ≥25%** de porn+hentai (`CUADROS`, línea `malo >= 0.25`). No detecta gore; si no carga, deja pasar. Pruebas: una imagen sexual con ropa salió 1% en `Mid` y 44% en `MobileNetV2` (el nivel 1 la veía más) → **el detector falla con escenas sexuales con ropa**; `InceptionV3` (29 MB) no llegó a cargar en las pruebas ("Variable … already registered" al cargarlo después de otro modelo). El modo prueba con puntuaciones se quitó (está en el historial de git: commits "Modo prueba…").
- Técnica ffmpeg.wasm: `@ffmpeg/core` 0.12.10 (jsDelivr, respaldo `BOT/ffmpeg/core`), `MAX_BYTES = 1000*1024`, fps [12,10,8], calidad mínima 35, audio opus 32 kbps. El dueño **no quiere** subir fps ni bajar calidad.
- Pausa: `<body class="pausado noche">` + `PAUSADO=true` en el bot. Hay estilos `noche` (estrellas, luna) y `pausado` (oculta todo menos el aviso y el botón del canal).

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

- Si cierran el canal: el dueño crea otro con el número del bot como **administrador** y me pasa el link. Cambiar el código `0029V…` en: `lib/web.js` (`CANAL_INVITACION`), `web/index.html` (los 3 `href` fijos: `canalArriba`, `canalListo`, `canalPausa`), `comandos/main/menu.js` y `comandos/main/ping.js`. (La fila guardada del canal viejo se descarta sola al arrancar; las páginas abiertas reenvían sus stickers solas.)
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
