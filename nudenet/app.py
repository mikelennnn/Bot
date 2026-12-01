"""Servicio de NudeNet (self-hosted, gratis) para revisar cuadros de video.

POST /nudity   cuerpo = la imagen (JPEG/PNG/WebP), o formulario con el campo "file"
               -> {"nudity": 0.0-1.0, "detecciones": [{"clase", "puntos"}]}
GET  /health   -> {"ok": true}

"nudity" es la puntuación más alta entre las partes expuestas detectadas
(genitales, pecho femenino, ano, glúteos). 0 = no se detectó nada.
Si pones la variable NUDENET_TOKEN, hay que mandar "Authorization: Bearer <token>".
"""
import os
import hmac
import tempfile

from fastapi import FastAPI, HTTPException, Request
from nudenet import NudeDetector

TOKEN = os.environ.get("NUDENET_TOKEN", "").strip()
MAX_BYTES = 8 * 1024 * 1024

# Partes que cuentan como desnudez explícita (las "COVERED" y la cara/pies/brazos no cuentan)
EXPUESTAS = {
    "FEMALE_GENITALIA_EXPOSED",
    "MALE_GENITALIA_EXPOSED",
    "FEMALE_BREAST_EXPOSED",
    "ANUS_EXPOSED",
    "BUTTOCKS_EXPOSED",
}

detector = NudeDetector()  # modelo ONNX incluido en el paquete (320n, ligero)
app = FastAPI()


def revisar_token(request: Request):
    if not TOKEN:
        return
    recibido = request.headers.get("authorization", "")
    if not hmac.compare_digest(recibido, f"Bearer {TOKEN}"):
        raise HTTPException(status_code=401, detail="No autorizado")


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/nudity")
async def nudity(request: Request):
    revisar_token(request)
    tipo = request.headers.get("content-type", "")
    if tipo.startswith("multipart/form-data"):
        form = await request.form()
        archivo = form.get("file")
        if archivo is None:
            raise HTTPException(status_code=400, detail="Falta el campo file")
        datos = await archivo.read()
    else:
        datos = await request.body()
    if not datos or len(datos) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="Imagen vacía o muy grande")

    with tempfile.NamedTemporaryFile(suffix=".img", delete=True) as tmp:
        tmp.write(datos)
        tmp.flush()
        try:
            resultado = detector.detect(tmp.name)
        except Exception as e:  # imagen dañada o formato raro
            raise HTTPException(status_code=422, detail=f"No se pudo leer la imagen: {e}")

    expuestas = [
        {"clase": d["class"], "puntos": round(float(d["score"]), 4)}
        for d in resultado
        if d["class"] in EXPUESTAS
    ]
    return {"nudity": max((d["puntos"] for d in expuestas), default=0.0), "detecciones": expuestas}
