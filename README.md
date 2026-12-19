# Surco

[Estudio web privado](https://surco-estudio-musical-7k4m.magneticduck16.chatgpt.site)

Surco es una aplicación de producción musical en español. Las sesiones y referencias se almacenan en el navegador de cada dispositivo y dirección web. El repositorio no incluye canciones ni datos personales de la biblioteca.

## Versión web

Con Node.js 22 o superior ejecuta `node build-web.cjs` y sirve la carpeta `dist` por HTTPS o localhost. No requiere instalar paquetes. El primer uso de la separación necesita conexión para descargar aproximadamente 181 MB del modelo [HTDemucs](https://huggingface.co/timcsy/demucs-web-onnx). Los navegadores compatibles lo guardan en caché.

## Versión de escritorio

Ejecuta `node server.cjs --ia` y abre http://127.0.0.1:4267. Para habilitar la descarga autorizada en Windows, instala el binario de [yt-dlp](https://github.com/yt-dlp/yt-dlp/releases) en `lib/yt-dlp.exe`. Para separar sin red coloca `htdemucs_embedded.onnx` en la raíz bajo el nombre `model.onnx`. Los conectores de Ollama y ACE-Step son opcionales y requieren sus respectivos servidores locales.

Consulta [LEEME.md](LEEME.md) para el uso de las sesiones, los controles y las limitaciones. Las licencias de bibliotecas y tipografías quedan en `lib/`.
