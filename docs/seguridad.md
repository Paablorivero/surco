# Seguridad de Surco

## Ejecución local

El servidor normal escucha en `127.0.0.1:4267`. Los conectores requieren una petición POST desde ese origen exacto, la cabecera de Surco y una conexión local. El modo `--red` expone el sitio en `0.0.0.0:4268` sin contraseña y rechaza ambos conectores, incluso desde el equipo anfitrión. Úsalo solo en una red privada de confianza y cierra el proceso al terminar.

La página declara una [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src) en el HTML, también en la compilación estática. Los scripts se sirven desde el propio origen. Los reproductores se limitan a YouTube sin cookies, Spotify y SoundCloud. El servidor local añade la cabecera CSP, bloquea la inclusión en marcos y envía COOP, COEP y nosniff. La política del worker local permite WebAssembly, los recursos de ONNX y la descarga de Hugging Face. En otros alojamientos las cabeceras y la política del worker dependen del servidor. Una etiqueta meta no aplica la directiva `frame-ancestors`.

## ACE-Step

Usa una carpeta dedicada, sin datos ajenos ni permisos de escritura para otros usuarios. ACE-Step y Surco deben ver los mismos archivos. Configura en Surco la carpeta real donde ACE-Step escribe su salida. Ejemplo para PowerShell en la terminal que arranca el servidor:

```powershell
$env:SURCO_ACE_OUTPUT_DIR = 'C:\Audio\ACE-Step\salida'
npm start
```

La variable no cambia la configuración de ACE-Step. Si falta, la generación se rechaza. Solo se acepta un parámetro `path`. Una ruta relativa se interpreta desde esa carpeta. Surco resuelve enlaces y comprueba la ubicación real, la extensión y el tamaño antes de solicitar el audio a ACE-Step. Se admiten WAV, MP3, FLAC, M4A y OGG de hasta 80 MiB. El límite de petición es 80 MiB para la carga multipart completa y 64 KiB para JSON. El proxy rechaza redirecciones.

## Verificación de archivos

Compara los resultados con la [tabla del README](../README.md#seguridad-e-integridad) y las fuentes de distribución.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\models\model.onnx
Get-FileHash -Algorithm SHA256 -LiteralPath .\tools\yt-dlp.exe
```

- El worker comprueba los 180 534 758 bytes y el SHA-256 del modelo cada vez que lo carga, tanto desde el disco como desde caché o red. Solo guarda una descarga verificada. Si falla la caché, se elimina la entrada y puedes reintentar. Para un archivo local incorrecto, sustituye la copia. Se requiere Web Crypto en un contexto seguro.
- El servidor verifica el ejecutable Windows x64 antes de cada ejecución. Si cambia la versión, contrasta el digest del artefacto con la publicación oficial de yt-dlp. Actualiza el hash en `server/youtube.cjs` y la tabla del README en el mismo cambio. Para el modelo, contrasta el identificador SHA-256 de Git LFS y revisa `web/workers/demucs.js`. Evita aceptar hashes calculados solo a partir de archivos de procedencia desconocida.

## Bibliotecas

| Carpeta de web/vendor | Paquete npm | Versión | Adaptaciones |
| --- | --- | --- | --- |
| onnx | onnxruntime-web | 1.31.1 | Distribución WASM, JS y MJS |
| lamejs | @breezystack/lamejs | 1.2.7 | Distribución IIFE |
| lucide | lucide | 1.94.0 | Distribución UMD minificada |
| demucs | demucs-web | 1.0.2 | processor.js garantiza un segmento mínimo, libera tensores y termina al alcanzar la última muestra |

Revisa mensualmente y antes de cada publicación las dependencias desde la raíz:

```sh
npm run audit:vendor
npm --prefix mobile audit
npm test
```

El [manifiesto de auditoría](../audit/package.json) y su lock fijan las versiones de origen. npm audit consulta avisos registrados para ese árbol de paquetes. Las adaptaciones locales y los binarios externos requieren revisión aparte. Para actualizar, compara los archivos de distribución con las copias incluidas, revisa las modificaciones de Demucs y actualiza las versiones, el lock y esta tabla. Comprueba después la separación, los iconos y la exportación.

## iOS

Solo Debug debe cargar `debug.xcconfig`. El destino Release fija `CAPACITOR_DEBUG = false`. Las pruebas revisan la configuración del proyecto. Antes de distribuir, revisa en Xcode los ajustes efectivos de Release y el Info.plist del archivo firmado.
