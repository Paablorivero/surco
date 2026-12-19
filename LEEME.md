# Surco · primera versión

## En este ordenador

Con Node.js 22 o superior, abre Abrir.cmd en Windows. También puedes ejecutar `node server.cjs --ia` desde esta carpeta y visitar http://127.0.0.1:4267 en Chrome o Edge. Mantén la consola abierta mientras trabajas. No hace falta instalar paquetes. No abras index.html directamente.

## En el móvil

Ejecuta Movil.cmd en una red privada de confianza. Comparte la aplicación por HTTP en las interfaces de red del PC mientras la consola esté abierta. Si Windows pide acceso, limítalo a la red privada. Abre en el teléfono la dirección «Movil» de tu misma wifi. No requiere publicar el proyecto. El audio se procesa en el dispositivo que abre la web. En este modo los conectores opcionales están desactivados. Demucs transfiere unos 181 MB del ordenador al navegador al usarlo por primera vez y necesita bastante memoria. Para canciones largas se recomienda el ordenador.

## Primera mezcla

1. Reproduce la demo o importa varias canciones a la vez. La primera importación sustituye las pistas de muestra. Al añadir voz se conserva la base.
2. En cada selector Todo, elige la parte. Demucs estima bajo, voces, batería y otros. La instrumental resta las voces. Otros puede contener varios instrumentos juntos. Para combinar dos partes de la misma canción importa el archivo dos veces.
3. Pulsa los tres puntos para ajustar el inicio, transponer, filtrar o eliminar. Añadir voz activa un filtro de graves y compresión. La estimación compara la nota predominante con la primera pista activa que no se llame Ritmo. Revisa la sugerencia antes de aplicar. El cambio de tono es global y puede introducir artefactos.
4. Prueba «equilibrar niveles», «una tras otra», «superponer», «sube pista 1 y baja pista 2». Las reglas operan sobre las partes ya seleccionadas. No sincronizan los golpes de canciones con distintos tempos.
5. En Creación, prueba «house a 120 bpm sin bajo». El secuenciador sintetiza ocho compases. Toma la nota estimada de la primera pista activa que no sea de voz. Puedes silenciar la referencia después. 
6. Analizar estima pico y nivel medio. Guarda la sesión antes de cerrar o recargar. WAV conserva audio sin comprimir. MP3 reduce el tamaño.

## Motores opcionales en el PC

- Mezcla con Ollama. Instala Ollama, descarga el modelo mediante `ollama pull qwen2.5:3b` y comprueba que el servicio esté en 127.0.0.1, puerto 11434. El modelo recibe el texto, nombres, niveles, partes, inicios y duraciones. Revisa los cambios que aplique.
- Creación con [ACE-Step 1.5](https://github.com/ACE-Music/ACE-Step-1.5/blob/main/docs/en/API.md). Sigue su instalación para tu hardware y arranca su API local en 127.0.0.1, puerto 8001, sin clave y sin exponerla a la red. Se piden 30 segundos y se pasa la primera pista activa no vocal como referencia WAV, excepto en la demo. El servidor de IA puede conservar archivos temporales. 
- Estos dos conectores son experimentales. Los modelos opcionales se instalan por separado y requieren memoria, disco y tiempo de cómputo. La aplicación no cobra por uso ni requiere cuenta.

## Código y recursos

index.html y style.css definen la interfaz. app.js contiene la reproducción Web Audio, mezcla, síntesis, análisis y exportación. server.cjs sirve los archivos y conecta con los motores locales. Bibliotecas en lib con sus licencias. Modelo [HTDemucs ONNX](https://huggingface.co/timcsy/demucs-web-onnx) mediante demucs-web. Iconos de Lucide y codificación MP3 con @breezystack/lamejs.



## Portada y referencias

Pulsa Comenzar para acceder al estudio. El logo vuelve al inicio sin cerrar la sesión. La barra se oculta al abrir una sesión y vuelve con el menú superior. El tema y las referencias se guardan en este navegador.

En Importar puedes cargar audio editable o pegar direcciones de YouTube, Spotify y SoundCloud. En Referencias puedes escuchar el contenido permitido por cada plataforma o abrirlo en su web. Al pulsar Escuchar se contacta con el proveedor externo. Si tienes un enlace corto, abre la página y copia la dirección completa. Usar archivo permite elegir una copia local para mezclar. Los enlaces no se incluyen en el audio exportado.

## Descargar audio de YouTube en Windows

Abre Surco en http://127.0.0.1:4267 desde el ordenador. En Importar, guarda un enlace de YouTube y elige Descargar. Selecciona MP3 a 192 kbps o WAV y pulsa Descargar e importar. Se guarda una copia mediante el navegador y se añade la pista decodificada a la sesión sin volver a comprimirla. Si el navegador bloquea el guardado, pulsa Guardar otra vez. La primera importación sustituye a la demo conservando las voces añadidas.

Usa únicamente vídeos propios o autorizados para descarga. El servicio local solicita el audio público a YouTube. No usa cuentas ni cookies de sesión. Quedan fuera los directos, los vídeos de más de 30 minutos, las fuentes de audio de más de 80 MB y los vídeos que exijan identificación. La disponibilidad puede cambiar. La descarga está desactivada desde otros dispositivos de la red. El WAV puede ocupar bastante más que el original.

La utilidad para Windows en lib/yt-dlp.exe procede de https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12 . Consulta su licencia y componentes en https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE . Si YouTube cambia sus formatos, puede ser necesario actualizar esa utilidad.

## Sesiones y separación

Tras Comenzar elige Mezcla o Creación. Abre una sesión, crea una en blanco o usa la demo. Edita el nombre en la barra superior. Guarda con Guardar o Ctrl+S. Surco también guarda la sesión actual antes de cambiar de colección o crear otra. Las sesiones incluyen el audio, sus ajustes y el historial de indicaciones en IndexedDB, dentro de este navegador y dirección. No se sincronizan entre dispositivos. Borrar los datos del sitio borra los proyectos. Exporta una copia de tu mezcla para conservarla aparte.

Pulsa Separar en pistas en la barra de transporte o en el menú de tres puntos de la canción. Al terminar aparecen cuatro pistas editables con la misma posición y la original queda silenciada. Guarda de nuevo para conservar el resultado. Para aislar una parte sin añadir pistas utiliza el selector Todo. La separación se ejecuta en segundo plano en ventanas solapadas de 7,8 segundos. Cancelar detiene el proceso y mantiene la pista de entrada. El modelo y las pistas finales siguen necesitando memoria, especialmente en canciones largas. La adaptación de demucs-web en lib/src/processor.js evita ventanas innecesarias y libera los tensores de cada paso.

En Referencias puedes buscar por título, canal, carpeta o notas. Pulsa la estrella para marcar una favorita o la carpeta con engranaje para organizarla. Los títulos y canales de YouTube se consultan en YouTube y se guardan en este navegador. Las miniaturas y la reproducción requieren conexión. Las carpetas de referencias son independientes de las sesiones.
