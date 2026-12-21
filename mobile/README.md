# Surco para iOS

## Instalar desde Safari

Abre [Surco](https://surco-estudio-musical-7k4m.magneticduck16.chatgpt.site/) en Safari en tu iPhone. En **Compartir**, selecciona **Añadir a pantalla de inicio** y activa **Abrir como app web** si aparece. Pulsa **Añadir**. El icono abre la biblioteca de sesiones. Consulta la [guía de Apple](https://support.apple.com/es-es/guide/iphone/iphea86e5236/ios).

Esta instalación requiere conexión para cargar la aplicación. La primera separación descarga unos 181 MB. Cada instalación conserva sus proyectos en el dispositivo.

## Compilar con Xcode

El proyecto de Capacitor incluye el cliente de Surco en una vista WKWebView y usa las extensiones Filesystem y Share para guardar o compartir MP3 y WAV. La carpeta `ios/App/App/public` se genera con la sincronización.

En un Mac con Node.js 22 o superior y Xcode compatible con Capacitor 8, ejecuta desde la raíz del repositorio:

```sh
cd mobile
npm ci
npm run sync
npm run open
```

1. En Xcode selecciona el destino **App** y abre **Signing & Capabilities**.
2. Elige tu equipo de desarrollo. El identificador provisional es `com.paablorivero.surco`. Si lo cambias, actualiza también `appId` en `capacitor.config.json`.
3. Conecta un iPhone o selecciona un simulador y pulsa **Run**.
4. Abre la demo y verifica reproducción, importación desde Archivos, guardado de sesiones y exportación con el menú Compartir. Prueba Demucs con una canción corta antes de procesar sesiones grandes.

Después de cambiar el cliente en `web/`, repite `npm run sync` dentro de `mobile/`. Las integraciones de escritorio se ejecutan desde el servidor local del ordenador.

## Estado

Se ha generado y sincronizado el proyecto en Windows. Quedan pendientes la compilación, firma, pruebas en dispositivo y distribución mediante TestFlight o App Store.
