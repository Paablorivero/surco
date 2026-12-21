# Surco

Estudio de producción musical para mezclar canciones, separar pistas con Demucs, crear bases y exportar audio WAV o MP3.

[Estudio web privado](https://surco-estudio-musical-7k4m.magneticduck16.chatgpt.site) · [Guía de uso](docs/guia.md) · [Arquitectura](docs/arquitectura.md)

![Editor multipista de Surco](web/assets/images/studio.png)

## Arranque rápido

Con Node.js 22 o superior, ejecuta desde la raíz del repositorio:

```sh
npm start
```

Abre [Surco en tu ordenador](http://127.0.0.1:4267) y pulsa **Comenzar → Probar demo**. En Windows también puedes usar `Abrir.cmd`. El cliente incluye sus dependencias y el servidor usa la biblioteca estándar de Node.js.

| Comando | Resultado |
| --- | --- |
| `npm start` | Servidor local para el ordenador en el puerto 4267 |
| `npm run start:lan` | Acceso móvil en la misma red privada, puerto 4268 |
| `npm run build` | Sitio estático en `dist/`, listo para servir por HTTPS |

## Dónde está cada cosa

| Carpeta | Contenido |
| --- | --- |
| [web/](web/) | Interfaz del navegador. La entrada es [index.html](web/index.html) |
| [web/js/audio/](web/js/audio/) | Importación, reproducción, tono, secuenciador, análisis, separación y exportación |
| [web/js/sessions/](web/js/sessions/) | Biblioteca, editor, carpetas y almacenamiento local |
| [web/js/references/](web/js/references/) | Enlaces, metadatos y reproductores externos |
| [web/js/assistant/](web/js/assistant/) | Instrucciones de mezcla y conexiones con motores de IA |
| [web/js/ui/](web/js/ui/) | Controles, pistas, diálogos y cambio de tema |
| [web/styles/](web/styles/) | Estilos por pantalla y componente |
| [web/assets/](web/assets/) | Tipografías e imágenes |
| [web/workers/](web/workers/) | Procesamiento de Demucs en segundo plano |
| [web/vendor/](web/vendor/) | Bibliotecas de terceros distribuidas con la aplicación |
| [server/](server/) | Servidor HTTP e integraciones de escritorio |
| [scripts/](scripts/) | Compilación de la versión web |
| [docs/](docs/) | Guías de uso y desarrollo |
| [licenses/](licenses/) | Licencias de los recursos y dependencias |

## Componentes opcionales

- **Demucs** descarga [el modelo ONNX](https://huggingface.co/timcsy/demucs-web-onnx) de unos 181 MB al primer uso. Para usarlo sin conexión en el servidor local, guarda el archivo en `models/model.onnx`.
- **YouTube** requiere [yt-dlp para Windows](https://github.com/yt-dlp/yt-dlp/releases) en `tools/yt-dlp.exe` para descargar audio autorizado desde el servidor local.
- **Ollama y ACE-Step** requieren sus propios servicios en el ordenador. Consulta la [configuración de motores](docs/guia.md).

Las sesiones y referencias se guardan en el navegador de cada dispositivo y dirección web. La versión estática funciona con los motores del navegador. Los conectores de escritorio requieren el servidor local.
