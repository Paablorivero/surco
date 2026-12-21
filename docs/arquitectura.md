# Arquitectura de Surco

## Inicio del cliente

[web/index.html](../web/index.html) ordena las hojas de estilo y los scripts clásicos. Los archivos JavaScript comparten el ámbito global del navegador. Respeta el orden de carga cuando añadas una función o cambies su ubicación.

1. [config.js](../web/js/config.js) y [state.js](../web/js/state.js) definen la disponibilidad de los servicios locales y el estado común de audio.
2. Las carpetas de cada función contienen su lógica y los eventos de sus controles.
3. [main.js](../web/js/main.js) inicia la reproducción visual, conecta la navegación y abre la pantalla correspondiente a la URL.

## Recorrido del audio

- [import.js](../web/js/audio/import.js) decodifica los archivos. [tracks.js](../web/js/ui/tracks.js) muestra las formas de onda y los controles.
- [playback.js](../web/js/audio/playback.js) construye el grafo de Web Audio. [export.js](../web/js/audio/export.js) reutiliza ese grafo para renderizar la mezcla.
- [separation.js](../web/js/audio/separation.js) envía ventanas de audio al [worker](../web/workers/demucs.js), recibe las pistas y combina los fragmentos solapados. El worker carga ONNX Runtime y la adaptación de demucs-web.
- [storage.js](../web/js/sessions/storage.js) conserva los metadatos y los canales de audio en IndexedDB. Antes de cambiar el esquema, comprueba la apertura de sesiones de versiones anteriores.

## Servidor y publicación

[server/index.cjs](../server/index.cjs) sirve los recursos de `web/` y el modelo local opcional. Las rutas de IA y YouTube se resuelven en [ai.cjs](../server/ai.cjs) y [youtube.cjs](../server/youtube.cjs).

[scripts/build-web.cjs](../scripts/build-web.cjs) copia el cliente a `dist/` y desactiva los servicios de escritorio en la configuración generada. Edita los archivos de `web/` y ejecuta de nuevo `npm run build` para publicar los cambios. La publicación del sitio se gestiona por separado de GitHub.

## Comprobación manual

1. Ejecuta `npm start`, abre la demo y reproduce unas pistas.
2. Cambia un volumen, guarda la sesión y vuelve a abrirla después de recargar.
3. Importa una muestra corta, separa sus cuatro pistas y exporta la mezcla.
4. Ejecuta `npm run build` y sirve `dist/` por HTTP local. Verifica la apertura de la biblioteca y la reproducción en la versión estática.
