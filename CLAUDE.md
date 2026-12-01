# Memoria del proyecto Zazzu (antes Erza-Bot-MD)

> Este archivo es la memoria de Claude para este repo. Léelo completo antes de hacer cualquier cosa.
> El dueño habla **español** (México). Responde siempre en español, claro y sin tecnicismos innecesarios.
> Última actualización: 1 dic 2026.

## 0. ESTADO ACTUAL (1 dic 2026)

### 0.1 Ahora mismo
- **La página de stickers está ABIERTA desde el 1 dic** (`PAUSADO=false` en `lib/web.js`, `FUERA_DE_SERVICIO=false` en la página; la constante `BOT` ya apunta a la Suga nueva). Para cerrar otra vez: ambos a `true` en **un solo push** a `main` (la fila guardada sigue saliendo); contador: cambiar `VOLVEMOS` (UTC). Al cerrar sale "Fuera de servicio · Volvemos en HH:MM:SS" y, al tocar "Elige un video", el aviso con el botón del canal. **Ya no abrir/cerrar sola ni por recordatorio: solo cuando el dueño lo diga.**
- **Suga nueva (1 dic):** se configuró el borrador en la cuenta nueva (ver §0.4): `NUMERO=522941992629`, `SESION_DIR=/data/sesion_erzabot_mx2`, volumen `/data` 1 GB, HTTPS 8080, memoria 256 MiB. El dueño ya dio Deploy (1 dic) y el bot se vinculó.
- **El bot SÍ está vinculado** (+52 294 199 2629, 1 dic 17:47 UTC). Ese número ya fue desconectado/baneado antes. **Pendiente: que sea ADMINISTRADOR del canal** (al arrancar el log dijo "NO es administrador"; sin eso los stickers se descartan con error 401). Si hay que revincular, el código sale en los logs cada ~3 min.
- **Después del Deploy:** pasarle el código más reciente (`get_logs` con `q: "código de vinculación"`; caduca en ~3 min, dárselo cuando él ya esté en Dispositivos vinculados → Vincular con número de teléfono). Confirmar `✅ Bot conectado` y `canal 1 de stickers listo`. El número del bot tiene que ser **ADMINISTRADOR del canal de stickers**: si no, error **401** y los stickers se descartan (el aviso "NO es administrador" es REAL).
- **Canal de stickers actual:** `0029Vb9MyVDB4hdIr38qm61Y` ("〔💜 Zazzu | Stickers 2 💜〕") en `lib/web.js` (`CANAL_INVITACION`), los 3 `href` de la página de stickers, `comandos/main/menu.js` y `ping.js`. Ya cerraron/banearon varios canales.
- **Canal GENERAL de Zazzu** (novedades; NO es el de stickers, el bot no lo usa): `https://whatsapp.com/channel/0029Vb9LZ2oI7Be6h4ymOw3V` (botón verde del inicio y página de contacto). Su descripción lleva el link del canal de stickers y `https://soyzazzu.vercel.app/`: si cambia el canal de stickers, avisarle que la actualice.
- **Fila:** para vaciarla a propósito, cambia el texto de `TANDA_FILA` en `lib/web.js` (hoy `'2026-11-30b'`) y haz push.

### 0.2 Pendientes (en orden)
1. Confirmar en logs que el bot es admin del canal y que salen stickers (`[canal 1] últimos 30 s`).
2. **`#menu` y `#ping` todavía dicen "ErzaBot" y usan ♦️**: propuesta mostrada, **esperando su sí**: pie `© Mikelennn\n© Zazzu`, botón `💜 CANAL`, título `〔 💜 𝐌𝐀𝐈𝐍 〕`. Subirlo junto con otro push (cada push reinicia el bot).
3. Correo de contacto sigue `erzabotmd@gmail.com` (`web/contacto/index.html`): cambiar cuando el dueño cree uno de Zazzu.
4. Dominio propio `soyzazzu.com` (libre por DNS el 30 nov; `zazzu.com`/`zazzu.app` ocupados) + Vercel Pro para monetizar. `stickers-con-sonido.vercel.app` se queda igual (está en TikTok y en stickers viejos).
5. Más herramientas en el inicio (§8).

### 0.3 Marca y estructura de la web
- **Marca "Zazzu"** (se dice "sá-su"). Mascota morada con audífonos; `web/logo.png`, íconos `web/icon-192.png`/`icon-512.png`; colores morado #8f2cff, rosa #ff4fc3, amarillo #ffd23f.
- **Paquete de los stickers:** `💜 Zazzu 💜` + `https://soyzazzu.vercel.app/` + autor `Mikelennn` (`lib/sticker.js` y copia `PAQUETE_WEB` en la página).
- **Web** (Vercel, Root Directory `web`): `web/index.html` = INICIO profesional SIN emojis (botón verde al canal general, tarjeta "Stickers con sonido" con portada `web/img/stickers-con-sonido.jpg?v=2`, tarjeta "Pronto más herramientas", pie con Privacidad/Contacto). Página de stickers en `web/stickers-con-sonido/index.html` (`/stickers-con-sonido`, título de texto y "‹ Inicio"). `/privacidad` y `/contacto` aparte. `web/vercel.json` redirige `stickers-con-sonido.vercel.app/` → `/stickers-con-sonido`. `soyzazzu.vercel.app` es dominio extra. La ruta VIP del bot sirve la página de stickers. Vercel Web Analytics activado.
- **Detector de porno (nuevo, 1 dic):** NudeNet corriendo en el celular, ver §2.1. Reemplazó a NSFWJS (16 cuadros, 25 %; sigue en el historial de git).
- **MODO PRIVADO (probado y REVERTIDO):** stickers al privado de cada persona. Funcionó técnicamente, pero **WhatsApp cerró la sesión del bot al minuto**. Código en el commit `6aa2c3b`. **No volver a activarlo sin advertir del baneo.**

### 0.4 Datos fijos
- **Suga (cuenta nueva desde el 1 dic):** cuenta `mikelbarrientos9@gmail.com`, org `mikelennn` (`jdj5nvtFl3UHgbYId69ZeTbYJqOdMfvW`), proyecto `Bot-screeching-trout` (`3ba9602b-82c9-457b-b0ea-463917f2837c`), entorno `production` (`62e6c3f7-f06e-4496-af9e-fe7d6632126d`), contenedor `bot` (`xt6l4ie7no4k`), volumen `data` (`h94ywji5gbg2`, 1 GB en `/data`). URL pública: `https://xt6l4ie7no4k-production-fisvgpy4.us-central1.suga.run`. Variables: `NUMERO`, `SESION_DIR`. Sin `VIP_CLAVE` → VIP apagada. Memoria 256 MiB, CPU 0.1. Plan hobby: 1 proyecto, 1 entorno, 0 dominios propios. Las cuentas anteriores de Suga ya no sirven (baneada/borrada); si el conector muestra otra cuenta, los ids de arriba cambian: confirmar con `whoami`.
- **Números usados:** +52 294 199 2629 (el actual en Suga), +1 207 464 5686, +58 424 511 6313, +51 902 466 542, +57 316 972 8262 (sesión cerrada 30 nov), +51 955 110 073. +1 (779) 303-8227 es el del VIP. Tener siempre un número de respaldo.
- **Vercel:** cuenta nueva del dueño; tope de 100 despliegues por día del plan gratis (§1).

## 1. Cómo trabajar con el dueño (muy importante)

- **Quiere los cambios en `main` y subidos ya** ("súbelo ya"). Suga construye solo al hacer push a `main`; Vercel también.
- **Cada push a `main` REINICIA el bot en Suga** (aunque solo cambie la página). La fila de los stickers de **subida directa se guarda en disco y se recupera**; la fila del método viejo (`/api/sticker`) y la de la página VIP sí se pierden. Junta cambios en un solo push.
- **Vercel gratis: máx. 100 despliegues por día.** Cada push a `main` despliega; **también cada push a una rama** (previews). **No subas a la rama `claude/conector-suga-conexion-fedxjg`** salvo que un hook lo pida, y junta cambios. Los hooks del entorno piden "commit y push" de lo pendiente.
- **No hagas cambios que no pidió.** Se molesta ("nunca te dije que lo hagas"). Ofrece opciones, recomienda una, y espera. Si hay duda entre opciones, pregunta.
- Cuando dice "dime por qué pasa antes de cambiarlo", explica primero y espera.
- Muchas veces prueba algo y luego pide **revertir** ("déjalo como estaba"): hazlo sin discutir.
- Se equivoca de número de opción a veces: confirma si hay duda. Escribe rápido y con faltas; interprétalo con criterio.
- Cuando pide "revisa el ritmo/promedio por minuto": lee los logs `[canal N] últimos 30 s: X publicados, Y rechazados…` y suma por minuto (dos ventanas de 30 s). Si lo contradice con datos que él ve, **revisa los logs de nuevo antes de discutir**.
- Seguridad: **nunca** pidas ni pegues API keys en el chat. Para credenciales usa el formulario seguro. Desde el **celular no puede aprobar** permisos de "create environment".
- No metas identificadores de modelo en commits/código. `rm -f package-lock.json` antes de commitear si hiciste `npm install`.
- Desde mi entorno **no se puede abrir** WhatsApp, jsDelivr, Vercel ni las URLs de Suga (proxy). Prueba con **Playwright** (ya instalado) usando rutas simuladas (`page.route`) y simulaciones en Node con módulos falsos.

## 2. Qué es el proyecto

Bot de WhatsApp (Baileys) + **página web para hacer stickers con sonido**. La gente entra a la página, elige un video, lo recorta, **su propio celular** hace el sticker (ffmpeg.wasm), ve una vista previa tipo chat de WhatsApp, lo envía y **se publica en un CANAL de WhatsApp**.

### Cómo se manda un sticker (flujo actual, muy importante)
1. **Subida directa:** la página pide permiso (`POST /api/directo/permiso`, devuelve host y auth de la cuenta del bot), pone el EXIF (nombre del paquete/autor) en el WebP, calcula el SHA-256 y **sube sticker y audio directo a WhatsApp** (`/newsletter/newsletter-sticker` y `/newsletter/newsletter-audio`; CORS lo permite). Reintenta hasta 6 veces pidiendo permiso nuevo.
2. La página avisa al bot (`POST /api/directo/publicar`, JSON con url/directPath/sha256/length de cada archivo). El bot valida (solo hosts `*.whatsapp.net`), **mete el sticker a la fila del canal, la guarda en disco** (`SESION_DIR/cola_canal_N.json`) y contesta con `{id, canal:{delante, minutos…}}`.
3. **Cola por canal** (`crearColaCanal` en `lib/web.js`): **1 sticker cada 3.75 s = 16 por minuto**, en orden estricto; cada sticker espera el aviso (ack) de WhatsApp; con error **429** se **reintenta el mismo** en el siguiente turno; otros errores: tras 6 se descarta; si en 10 min no sale, se avisa error. Sin aviso en 10 s se da por aceptado. Al reiniciar el bot se recuperan los stickers de la fila (solo los del mismo canal y de la misma `TANDA_FILA`).
4. **La página vigila:** cada 10 s pregunta `/api/estado?id=`. Si el sticker se perdió (404) o falló, **lo vuelve a mandar sola** (hasta 8 veces) porque lo tiene en el celular. Sin duplicados: el bot repite id si llega el mismo sticker (huella `d:`+sha). Si la subida directa no se puede, usa el **método viejo** (`POST /api/sticker`, el bot sube con su internet) y sigue intentando ~40 rondas.
5. El texto de espera usa la fila real: "Van N antes que tú: llega en unos M minutos".
- **VIP** (`/vip/<VIP_CLAVE>`, `POST /api/vip/sticker`, privado del +1 (779) 303-8227) usa siempre el método viejo. Hoy apagada (sin `VIP_CLAVE`).
- Solo **1 sticker en la fila por persona** (`X-Cliente`); contador diario en `SESION_DIR/contador.json` (día de México).

### Archivos
| Archivo | Qué hace |
|---|---|
| `index.js` | Arranca todo: comandos, WhatsApp (código de 8 dígitos con env `NUMERO`), sesión en `SESION_DIR`. `APAGADO=1` = bot apagado. Ignora 2 grupos. Tiene `process.on('uncaughtException'/'unhandledRejection')` (anota y sigue; un error raro puede dejar el bot "vivo pero roto" y a veces solo se arregla reiniciándolo). |
| `lib/web.js` | Servidor HTTP (8080): `/api/info`, `/api/estado`, `/api/directo/permiso`, `/api/directo/publicar`, `/api/sticker`, `/api/vip/sticker`, `/ffmpeg/*`, estáticos. Constantes: `CANAL_INVITACION`, `CODIGOS_CANALES`, `PAUSADO`, `INTERVALO_MS=3750`, `A_LA_VEZ=5` (método viejo), `VIP_JID`. Soporta **varios canales** (`canales[]`, `elegirCanal()`) aunque hoy hay uno. |
| `lib/sticker.js` | `enviarSticker()` (método viejo), `ponerDatosSticker()` (EXIF). |
| `lib/cache.js` | Rendimiento + log `[estado]` cada minuto. `lib/respaldo.js`: respaldo HF (no se usa). |
| `web/index.html` | INICIO de Zazzu. `web/sw.js` + manifest + íconos: app instalable y notificaciones (no cachea la página). |
| `comandos/main/menu.js`, `ping.js` | `#menu` y `#ping` (llevan el link del canal). |

### 2.1 La página de stickers (`web/stickers-con-sonido/index.html`)
- Arriba: botón verde del canal, "Prohibido porno o gore", contador del día, "Instalar como app". Editor: recorte, inicio y duración hasta 20 s. Vista previa estilo WhatsApp → "Enviar". Secciones plegables (cómo funciona, preguntas).
- **Detector de porno/desnudez (NudeNet en el celular, sin servidor):** al tocar "Crear sticker", la página saca **1 cuadro por segundo** del pedazo elegido con ffmpeg.wasm (`fps=1`, ya con el recorte, 480 px, **PNG: el JPEG de ffmpeg.wasm se cuelga con algunos videos (5 fps, VP9/WebM), por eso daba "No se pudo leer ese video"**) y revisa cada uno con el modelo `web/modelos/320n.onnx` (12 MB, NudeNet v3) usando **onnxruntime-web 1.18.0** (¡no subir de versión! la 1.19+ quitó la variante sin SIMD y los celulares viejos dejarían de funcionar; la 1.17 no abre el modelo). **Regla de rechazo (1 dic, decisión del dueño tras un falso positivo con gatitos): umbral por parte (`UMBRAL_POR_PARTE`: genitales 0.30, glúteos y ano 0.40, **pecho 0.65**; un video de gatitos blancos dio "pecho 61 %" en 2 cuadros, por eso el pecho no baja de ahí; el 1 dic se colaron videos al canal y el dueño pidió **más estricto**, así que se bajaron glúteos/ano (de 0.50) y pecho (de 0.75); si sigue dando falsos positivos con animales, la alternativa es un modelo más grande (~50 MB, lento en celulares malos)) y hacen falta 2 cuadros sospechosos (`CUADROS_PARA_RECHAZAR`; en videos de 1 o 2 cuadros se necesitan todos).** El mensaje de rechazo dice qué parte, cuánto y en qué segundo (sirve para afinar). **Excepción de alta confianza (`ALTA_CONFIANZA = 0.75`): UN solo cuadro con ≥ 75 % en cualquier parte expuesta rechaza el video** (cierra el hueco de los videos largos con un solo cuadro explícito). Los videos que pasan pero se acercaron (≥ 80 % de su umbral) se anotan en los logs como `[evento] creado … CERCA <parte> <%> (N sospechosos) / <resolución MB s>`: sirve para afinar umbrales con datos reales. Pensado para celulares malos: motor desde jsDelivr con respaldo unpkg, modelo propio (Vercel, caché larga en `web/vercel.json`) con respaldo jsDelivr/GitHub, 1 hilo, 1 cuadro a la vez, "Revisando el video… N de M" a la vista, recuperación automática si un cuadro falla (1.º reinicia el detector, 2.º además apaga ffmpeg para liberar memoria y lo vuelve a cargar antes de hacer el sticker; si sigue, error con "(Detalle: …)" para diagnosticar), se descarga **después** del conversor (no juntos) y la memoria del detector se **libera** al terminar. Ojo: NudeNet le pasa los colores al modelo en orden **BGR** (el código lo copia; comprobado contra NudeNet en Python, diferencia ~0.01). **Si no se puede revisar (navegador sin WebAssembly, sin internet, memoria) el video NO pasa** y sale un mensaje claro (decisión del dueño: debe funcionar/bloquear en todos). Probado con Chromium: normal, sin SIMD, fuente caída, todo caído, rechazo y CPU 6x más lenta. No detecta gore; no se probó con desnudez real. La vista previa avisa "tu video original ya es blanco y negro" cuando los cuadros casi no tienen color (los videos grises que veía el dueño eran así: la página conserva el color, comprobado). Licencia: NudeNet es GPL-3 (el modelo va en el repo; revisar si se monetiza). Reemplazó a NSFWJS (historial de git).
- Técnica ffmpeg.wasm: `@ffmpeg/core` 0.12.10 (jsDelivr, respaldo `BOT/ffmpeg/core`), `MAX_BYTES = 1000*1024`, audio opus 32 kbps. **FPS (decisión del dueño, 1 dic): video de menos de 10 s → 20 fps; de 10 s en adelante → 10 fps** (`fpsPara`, `SEGUNDOS_FLUIDOS`); los fps son fijos y lo que se ajusta para caber en 1 MB es la calidad. Si ni con la calidad más baja cabe, primero **achica el detalle de la imagen** (75 %, luego 50 %, `reduccion` en `comprimir`) conservando los fps, y solo como último recurso baja a 10 y luego 8 fps (si aun así no cabe, error "demasiado pesado"). Se probó leer el video directo del archivo (WORKERFS, sin copiarlo a la memoria de ffmpeg) y **se descartó**: falló con un video de 1.2 GB y no ayudaba con los normales (el dueño dice que nadie sube más de ~50 MB). Errores reales vistos en producción (avisos 1 dic): `RuntimeError: memory access out of bounds` en Android Chrome 8 GB y "No se pudo hacer el sticker" en iPhone Safari: causa sin confirmar (no se reprodujo con videos de prueba hasta 4K/610 MB). La página avisa en vivo "si quieres buena calidad, que dure máximo 10 segundos" (`#tipFps` y en "¿Cómo funciona?"). Antes eran 12/10/8 con calidad mínima 35 (el dueño no quería bajar calidad; ahora aceptó el trato fps↔calidad).

### 2.1b Avisos anónimos (1 dic) — cómo saber qué le pasa a la gente
- La página manda `POST /api/evento` (texto JSON, sin datos personales) con `tipo` (`inicio`, `creado`, `rechazado`, `error_detector`, `error_carga`, `error_video`, `error_navegador`, `error_pesado`, `error_otro`), navegador en general (`android-chrome`, `tiktok-app`…), RAM aproximada y el motivo. El bot (`recibirEvento` en `lib/web.js`) los anota: cada fallo en una línea `[evento] tipo (navegador, RAM): motivo` y cada minuto un resumen `[eventos] último minuto: inicio N, creado N… | por navegador (inicio→creado): …`. Tope 500/min. Se leen con `get_logs` y `q: "evento"`. **Para diagnosticar "¿a la gente le falla?": comparar inicio vs creado, y ver qué navegador tiene 0 creados (por ejemplo `tiktok-app`).** La página de privacidad lo explica.
- **Datos de producción (1 dic, ~20:00–20:21 UTC):** de 294 intentos solo se creó el 49 % (Android Chrome 52 %, **iPhone Safari 25 %**); 0 rechazos por porno; casi todos los errores son `RuntimeError: memory access out of bounds` (Android, incluso 8 GB) y `Out of bounds memory access (Module_malloc…)` (iPhone): **ffmpeg.wasm sin memoria o dañado tras el primer fallo** (los reintentos fallaban al instante). Arreglo (1 dic): `reiniciarConversor()` tras cualquier fallo (`ffmpegRoto`) y **siempre antes de cada sticker en iPhone/iPad** (`esIOS`); el aviso de error ahora trae `en: <etapa> / <resolución, MB, segundos> / <motivo>`; `ffmpeg?.off` ya no falla con null. **Resultado medido (20:33–20:42 UTC, 10 min):** creados 49 % → **73 %** (iPhone Safari 25 → 68 %, Android Chrome 52 → 75 %), errores 146 → 45. Los `memory access out of bounds` que quedaban venían de pestañas viejas sin recargar.
- **Causa raíz de gran parte de las ráfagas de error (reproducida):** el botón "Crear sticker" no se desactivaba hasta DESPUÉS de una consulta de red (`await info()`), así que 2–5 toques seguidos arrancaban **varios intentos a la vez** sobre el mismo ffmpeg → `Cannot read properties of null (reading 'off')`, `ffmpeg is not loaded`, `called FFmpeg.terminate()`, `invalid session id`. Arreglo: `trabajando = true` y `enviar.disabled = true` desde el primer toque, y `if (trabajando) return`.
- **iPhone/iPad: máximo 10 s** (`MAX_SEGUNDOS_IOS`): todos los fallos de iPhone eran videos de 20 s en la etapa "Calculando la mejor calidad" (memoria al comprimir). La página lo avisa.
- Errores que quedaban en páginas nuevas: Android "Leyendo el video / No se pudo leer ese video" (~6 por 10 min, sin causa clara).

### 2.2 Detalles técnicos que costó descubrir
- Librería: fork **`@itsliaaa/baileys` ^0.5.6**. Canales: `newsletterMetadata('invite', código)`. **Un canal NO avisa al enviar si rechazó el mensaje**: hay que escuchar `ws.on('CB:ack,class:message')` (error `429` = demasiado rápido). `refreshMediaConn(false)` da host/auth para subir.
- **Sticker con sonido** = `stickerMessage` con `isAnimated: true` y un `audioMessage` embebido (url/directPath/fileSha256/fileLength). En canales los archivos van **sin cifrar**.
- **Límite de WhatsApp medido: ~16 mensajes por minuto POR CANAL.** Con 2 canales a la vez se midieron ~31/min sin rechazos. Mandar más rápido solo genera 429 (y probablemente contribuyó a que baneen canales).
- El **internet de subida de Suga (~3 Mbps)** hacía lento el método viejo; la subida directa desde el celular lo quitó.
- EXIF del WebP: chunk EXIF (TIFF, tag 0x5741, JSON `sticker-pack-name`/`sticker-pack-publisher`). `PAQUETE = '💜 Zazzu 💜\nhttps://soyzazzu.vercel.app/\n'`, `AUTOR = 'Mikelennn'`.
- Compartir un sticker desde una página web NO funciona (llega sin sonido): el sonido solo lo manda una cuenta conectada.

## 3. Dónde corre: Suga

- Repo **mikelennnn/Bot**, rama **main**, build railpacks, **auto build on push**. Contenedor: puerto **8080** con HTTPS público (`update_container` `networkingPublic: {https:[{port:8080}]}`), volumen 1 GB en `/data`.
- Cambios de variables/recursos/red son **borrador** hasta que el dueño da clic en **Deploy** (el conector no despliega). Un push a `main` solo actualiza la imagen de un contenedor ya desplegado.
- Herramientas MCP de Suga: `get_logs` (acepta `q`), `get_environment`, `get_draft`, `set_env_variable`, `update_container`, `set_scaling`, `add_volume`…
- Logs útiles: `[canal N] últimos 30 s: X publicados, Y rechazados, en cola Z` (ritmo real), `[web] sticker DIRECTO recibido (… KB) → canal N, delante: X`, `[estado] cpu … memoria … http N/min`, `Tu código de vinculación: XXXXXXXX` (si se repite cada ~3 min = WhatsApp cerró la sesión).
- Plan gratis: CPU 0.1, memoria 256 MiB, 1 GB disco, 1 proyecto. El reparto entre dos bots no ayudó (el límite es por canal).

## 4. WhatsApp: canal, números y baneos

- Si cierran el canal: el dueño crea otro con el número del bot como **administrador** y pasa el link. Cambiar el código `0029V…` en: `lib/web.js` (`CANAL_INVITACION`), `web/stickers-con-sonido/index.html` (los 3 `href`: `canalArriba`, `canalListo`, `canalPausa`), `comandos/main/menu.js` y `comandos/main/ping.js`. (La fila guardada del canal viejo se descarta sola; las páginas abiertas reenvían sus stickers solas.)
- Los **números** se caen seguido (cliente no oficial). Para cambiar: `NUMERO` + `SESION_DIR` nuevo → Deploy → leer el código en logs → vincular en el celular.
- Recomendaciones dadas: números reales con historial, canal de respaldo listo, **no mandar demasiado rápido** (máx. 16/min por canal).
- Grupos donde el bot no responde: `GDQuWpvGBbWI4JcpNKghzG`, `CpIIZ50p0gsBmyI7FQraBT`. Footer actual: `© Mikelennn\n© ErzaBot` (ver pendiente 3).

## 5. Decisiones del dueño (no repetir)

- Sí: página en Vercel; solo el link de la página en videos (el canal cambia); vista previa tipo chat; notificación al publicarse; app instalable; contador diario; detector de porno (hoy NudeNet en el celular, 1 cuadro por segundo, umbral por parte y 2 cuadros); subida directa desde el celular; quitar `#s2`; página VIP (hoy apagada).
- No: `#bloquear`; idiomas EN/PT; subir fps/bajar peso; aprobar stickers a mano; stickers sin bot; segundo bot; **por ahora** un solo canal (el bot ya soporta varios en `CODIGOS_CANALES`; la ruleta de reparto está en el historial de git).
- Monetizar: el dueño **planea** dominio propio + Vercel Pro. Ya se le explicó que Vercel Hobby es solo no comercial, que AdSense pide dominio propio y contenido (audios con derechos y bot no oficial son riesgos), y alternativas (donaciones, pagar por saltar fila, patrocinios).
- Hugging Face Docker es de pago; GitHub Actions/Colab no sirven de servidor.

## 6. Mudanza a un servidor más rápido (opcional, no urgente)

- Opciones: Oracle Cloud Always Free (rechazó 2 tarjetas), Hetzner (~€4/mes), PC en casa + Cloudflare Tunnel. Al mudar: actualizar `BOT` en la página, apagar el otro servidor (`APAGADO=1`), vincular el número.

## 7. Videos tutoriales para TikTok

- Herramientas: ffmpeg estático de npm (`ffmpeg-static`, sin `drawtext`; usar Pillow + subtítulos ASS), fuentes Inter. ElevenLabs: el dueño prefiere **generar él la voz** y mandarme el MP3 (la cuota de la cuenta estaba agotada). El último video (40 s): TikTok → página → primero unirse al canal general → canal de stickers → link → hacer el sticker.
- Reglas: gancho al inicio, aviso al final; link de **la página** y QR al final (no el del canal); censurar barra de dirección con links viejos, galería, chats y el "admin" del canal; decir que el link está en el perfil y comentarios; en TikTok explicar **3 puntitos → Abrir en el navegador**.

## 8. Ideas pendientes (el dueño quiere que la página sea de "muchas cosas")

Herramientas nuevas que corren en el celular (mismo ffmpeg.wasm, no cargan al bot): **menú de herramientas**; **dividir video para estados de WhatsApp (30 s)**; **enlace wa.me con QR**; **comprimir video para WhatsApp**; **video a audio / nota de voz / tono de llamada**; **foto + audio → sticker con sonido**; sticker de foto; quitar fondo (modelo ~40 MB); meme con texto; video a GIF; letras bonitas; foto de perfil circular. Recomendación dada: empezar con el menú + dividir video + wa.me + video a audio/tono, en un solo push. Cada herramienta con su propia página y texto para Google. No recomendado: bajar videos de TikTok/YouTube o quitar marcas de agua. Otras mejoras: tutorial de primera vez, barra de avance en la revisión, vista previa al compartir (Open Graph), botón compartir, "Mis stickers", reportar sticker, aviso configurable desde el bot.
