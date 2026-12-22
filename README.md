![Surco](docs/assets/banner.png)

<p align="center">
  <a href="https://surco-estudio-musical-7k4m.magneticduck16.chatgpt.site"><strong>Abrir Surco</strong></a>
  &nbsp; · &nbsp; <a href="#arranque-local">Arranque local</a>
  &nbsp; · &nbsp; <a href="docs/guia.md">Guía de uso</a>
  &nbsp; · &nbsp; <a href="docs/arquitectura.md">Arquitectura</a>
</p>

**Surco** es un estudio de producción musical en español que funciona en el navegador y cuenta con un proyecto para iOS. Puedes partir de una canción, separar la voz del acompañamiento, combinarla con otra base y exportar el resultado. También puedes crear una instrumental desde cero con el secuenciador.

![Sesión Medianoche en Surco con tres pistas de ritmo, teclas y bajo y el asistente de creación abierto](docs/assets/estudio.png)

*Sesión «Medianoche». La indicación «House a 124 BPM» genera ocho compases con pistas independientes de ritmo, teclas y bajo.*

## Surco en iPhone

Abre [Surco](https://surco-estudio-musical-7k4m.magneticduck16.chatgpt.site/) en Safari y pulsa **Compartir → Añadir a pantalla de inicio**. Activa **Abrir como app web** si aparece y toca **Añadir**. Abre Surco desde su icono para crear tus sesiones.

El [proyecto para iOS](mobile/README.md) permite compilar una versión con Capacitor y Xcode. Requiere firma y pruebas en un dispositivo antes de su distribución.

## Tu primera sesión

Para probar Surco sin archivos propios, pulsa **Comenzar → Mezcla → Probar demo → Mezcla simple**. Escucha el cambio entre dos canciones, pulsa **Automática** y prueba un fundido suave o un corte. Las flechas cambian el orden. La demo de **Mezcla Studio** permite trabajar por separado con ritmo, teclas y bajo.

| En el modo… | Prueba esto | Resultado |
| --- | --- | --- |
| **Mezcla simple** | Añade dos canciones, selecciona el cambio y pulsa **Escuchar cambio**. | Previsualiza el cruce y conserva el resultado al exportar. |
| **Mezcla Studio** | Importa una canción y pulsa **Separar en pistas**. | Demucs genera voces, bajo, batería y otros instrumentos. La pista original queda silenciada para que puedas comparar. |
| **Mezcla Studio** | Abre **Asistente IA**, selecciona **Reglas locales** y escribe «Una tras otra». | Las pistas se colocan en secuencia según su duración. |
| **Creación** | Abre **Nueva sesión** y escribe «Lo-fi a 80 BPM» en el **Secuenciador**. | Obtienes una base de ocho compases que puedes editar por pistas. |
| **Creación** | Pulsa **Añadir voz** y abre los tres puntos de la pista. | Puedes ajustar el inicio, estimar el tono a partir de otra pista y cambiarlo en semitonos. |

Surco guarda los cambios automáticamente en este navegador. **Guardar** lo hace al instante. En la biblioteca, **Organizar → Descargar .surco** guarda una copia editable con audio e historial. **Abrir .surco** la recupera con un nuevo ID. **Exportar** genera un archivo estéreo a 44,1 kHz en WAV de 16 bits o MP3 de 192 kbps.

> [!IMPORTANT]
> Las sesiones y referencias se almacenan por navegador, dispositivo y dirección web. La versión alojada y el servidor local tienen bibliotecas independientes. Al borrar los datos del sitio se eliminan los proyectos guardados en ese navegador.

## Arranque local

Necesitas Git, [Node.js 22 o superior](https://nodejs.org/) para trabajar con este repositorio público. El cliente incluye sus bibliotecas y el servidor usa los módulos estándar de Node.js.

```sh
git clone https://github.com/Paablorivero/surco.git
cd surco
npm start
```

Abre [Surco en el ordenador](http://127.0.0.1:4267) y mantén la terminal abierta mientras trabajas. En Windows también puedes hacer doble clic en [Abrir.cmd](Abrir.cmd).

| Comando | Uso |
| --- | --- |
| `npm start` | Abre el servidor local en el puerto `4267` con los conectores de escritorio habilitados. |
| `npm run start:lan` | Sirve la app en todas las interfaces, sin autenticación, en el puerto `4268`. Úsalo solo en redes privadas de confianza. Conecta el móvil a la misma red wifi privada y abre la dirección que aparece en la terminal. En Windows puedes usar [Movil.cmd](Movil.cmd). |
| `npm run build` | Genera el sitio estático en `dist/`. Publica el contenido de esa carpeta en un servidor HTTPS. |

## Seguridad e integridad

Surco verifica estos archivos antes de usarlos. Si una nueva versión cambia el hash, consulta la [guía de seguridad](docs/seguridad.md) antes de actualizar la referencia.

| Archivo | SHA-256 |
| --- | --- |
| [HTDemucs ONNX](https://huggingface.co/timcsy/demucs-web-onnx/blob/main/htdemucs_embedded.onnx) | `e5e425c17683f163a472462eb5f5a4ffcd11c31858d57fbd0833b012d8b88077` |
| [yt-dlp.exe 2026.12.12](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) | `4ecf269cf8d492df9a1e5c8b52658a2b531bb18cb7739045229707fa3d8c76b6` |

En el modo de red, los conectores locales de IA y descarga quedan desactivados. Para separar pistas con Demucs, abre la versión HTTPS o el servidor local en `127.0.0.1`. En una IP de la wifi por HTTP puede faltar la verificación criptográfica del navegador.

Consulta las [versiones y cambios de las bibliotecas](docs/seguridad.md#bibliotecas) y ejecuta `npm run audit:vendor` para revisar sus dependencias.

## Funciones y requisitos

La mezcla, el secuenciador y la exportación se ejecutan en el navegador. Los motores opcionales amplían las instrucciones que puede interpretar el asistente.

| Componente | Dónde funciona | Configuración |
| --- | --- | --- |
| **Demucs** | Web y escritorio | La primera separación descarga [HTDemucs ONNX](https://huggingface.co/timcsy/demucs-web-onnx), unos 181 MB. Para usarlo sin conexión desde el servidor local, guarda el modelo en `models/model.onnx`. |
| **Importar audio por enlace** | Web y escritorio | Pega una URL HTTPS directa con acceso CORS en **Importar**. En navegadores compatibles, **Guardar copia en carpeta** organiza el audio por sesión y fuente. |
| **Referencias** | Web y escritorio | Guarda enlaces de YouTube, Spotify y SoundCloud. Organízalos con carpetas, favoritos y notas. YouTube proporciona el título, el canal y la miniatura cuando están disponibles. |
| **Audio abierto** | Web y escritorio | En Importar, busca en Wikimedia Commons y añade audio directamente. Comprueba las condiciones de la licencia. |
| **Búsqueda e importación desde YouTube y SoundCloud** | Windows con `npm start` | Instala el ejecutable verificado indicado a continuación. Busca por artista o título o pega un enlace. **Añadir a la mezcla** lee el audio en memoria sin crear un archivo en Descargas. |
| **Descarga de YouTube** | Windows con `npm start` | Coloca [yt-dlp.exe 2026.12.12](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12) en `tools/yt-dlp.exe`. Usa vídeos propios o autorizados para descarga. |
| **Ollama** · experimental | Escritorio con `npm start` | Ejecuta `ollama pull qwen2.5:3b` y activa el servicio en el puerto `11434` para interpretar instrucciones de mezcla. |
| **ACE-Step 1.5** · experimental | Escritorio con `npm start` | Define `SURCO_ACE_OUTPUT_DIR` con la ruta absoluta de la carpeta de salida antes de arrancar Surco. Activa la [API local de ACE-Step](https://github.com/ACE-Music/ACE-Step-1.5/blob/main/docs/en/API.md) en el puerto `8001` para generar instrumentales de 30 segundos. |

Crea las carpetas `models/` y `tools/` cuando instales los componentes correspondientes. La [guía de uso](docs/guia.md) detalla cómo enviar una pista de referencia al generador y qué datos recibe cada servicio.

<details>
<summary><strong>Solución de problemas frecuentes</strong></summary>

- **La separación tarda varios minutos.** Comprueba la conexión durante la primera descarga. El procesamiento depende de la memoria y la CPU del dispositivo. Puedes cancelar y probar un fragmento más corto.
- **Falta una sesión guardada.** Comprueba que has abierto la misma dirección en el mismo perfil del navegador. Revisa también si la guardaste en Mezcla o Creación.
- **El móvil no conecta al servidor.** Comprueba que el ordenador sigue ejecutando `npm run start:lan` y utiliza la dirección de la red privada que indica la terminal.
- **Una referencia no se escucha en la mezcla exportada.** El reproductor sirve para escuchar y comparar. Usa **Añadir** si está disponible o importa una copia de audio autorizada para incorporarla a la línea de tiempo.

</details>

## Arquitectura

![JavaScript, Node.js, WebAssembly, ONNX, HTML5 y CSS](docs/assets/tech.png)

El navegador procesa y reproduce las pistas con **Web Audio API**. Un **Web Worker** ejecuta Demucs mediante ONNX Runtime y WebAssembly para mantener la interfaz disponible durante la separación. **IndexedDB** guarda los canales de audio y los ajustes de cada sesión.

| Área | Archivos de entrada |
| --- | --- |
| Interfaz y navegación | [HTML](web/index.html) · [Inicio](web/js/main.js) · [Controles](web/js/ui/) · [Estilos](web/styles/) |
| Procesamiento musical | [Audio](web/js/audio/) · [Separación en segundo plano](web/workers/demucs.js) |
| Proyectos y biblioteca | [Sesiones](web/js/sessions/) · [Referencias](web/js/references/) |
| Asistente y servicios locales | [Asistente](web/js/assistant/) · [Servidor HTTP](server/index.cjs) · [IA](server/ai.cjs) · [YouTube](server/youtube.cjs) |
| Publicación | [Configuración del cliente](web/js/config.js) · [Compilación web](scripts/build-web.cjs) |

Para modificar el proyecto, empieza por la [guía de arquitectura](docs/arquitectura.md). Describe el orden de carga, el recorrido del audio y las comprobaciones que conviene hacer antes de publicar.

## Créditos

Surco utiliza [Lucide](web/vendor/lucide/) para los iconos, [Barlow Condensed](web/assets/fonts/) para la tipografía, [demucs-web](web/vendor/demucs/) y [ONNX Runtime](web/vendor/onnx/) para separar pistas, y [lamejs](web/vendor/lamejs/) para codificar MP3. Los logotipos tecnológicos del README proceden de [Simple Icons](https://github.com/simple-icons/simple-icons/tree/16.41.0).

[Licencias de las dependencias y recursos](licenses/)

## Cuentas y nube

La web publicada permite iniciar sesión con ChatGPT. La administración y dos plazas fundadoras están reservadas. Cada fundador puede invitar a cinco usuarios normales. El trabajo local sigue disponible sin cuenta. Consulta la [guía de invitaciones y almacenamiento](docs/guia.md#cuentas-y-copias-en-la-nube).

El servidor de la web alojada está en [cloud/worker.mjs](cloud/worker.mjs). Para este despliegue, Sites sirve los recursos de `dist/client/`, el Worker en `dist/server/index.js` y aplica [las migraciones SQLite](drizzle/) a D1. Utiliza los enlaces `DB` y `BUCKET` para D1 y R2. Configura `SURCO_ADMIN_EMAIL` como secreto del servidor. La identidad procede de las cabeceras verificadas por Sites. Nunca expongas este Worker directamente con cabeceras de identidad proporcionadas por el cliente. La compilación estática por sí sola no incluye estos servicios.
