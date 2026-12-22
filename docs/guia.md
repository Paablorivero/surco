# Surco · primera versión

## Dos formas de mezclar

En **Mezcla**, pulsa **Nueva sesión** y elige **Mezcla simple** o **Mezcla Studio**. También puedes elegir el modo al importar desde la biblioteca o probar una demo. Cada sesión guardada recuerda su vista. Las mezclas antiguas se abren en Studio. La franja naranja indica la última sesión abierta con pistas. La forma de onda resume las pistas audibles al guardar. En sesiones anteriores muestra un fragmento de la primera pista disponible hasta que vuelvas a guardar.

**Simple** organiza canciones en secuencia. Sube o baja cada canción con las flechas. Toca su número para reproducirla desde el inicio o la onda para ir a un punto. El botón **Pistas** permite elegir qué se escucha, ajustar el volumen y separar la canción con Demucs. Las partes separadas viajan juntas al reordenar.

Pulsa el nombre del cambio entre canciones para editarlo. **Escuchar cambio** incluye hasta tres segundos antes y después. Los ajustes se aplican al momento. Usa **Guardar** para conservar la sesión.

- **Automática** solapa el 20 % del tema más corto, hasta ocho segundos, con un fundido de potencia constante. No sincroniza BPM ni tonalidad.
- **Suave** baja una canción y sube la otra de forma lineal.
- **Filtro** atenúa los agudos de la canción saliente y deja entrar los graves de la siguiente poco a poco.
- **Superponer** conserva ambos volúmenes durante el cruce.
- **Corte** reproduce los temas seguidos, sin solape.

Los tres cruces manuales permiten hasta 30 segundos, limitados por el audio disponible. Cada cambio acompaña a la canción que sale. La línea del gráfico representa el volumen durante el cambio.

**Abrir Studio** conserva los tiempos y fundidos y da acceso a la línea temporal, la edición de cada pista y el asistente. Al volver a Simple, Surco pide confirmación si necesita sustituir los tiempos ajustados manualmente. Exportar usa la misma mezcla que la reproducción.

## En este ordenador

Con Node.js 22 o superior, abre Abrir.cmd en Windows. También puedes ejecutar `node server/index.cjs --ia` desde esta carpeta y visitar http://127.0.0.1:4267 en Chrome o Edge. Mantén la consola abierta mientras trabajas. No hace falta instalar paquetes. No abras index.html directamente.

## En el móvil

Ejecuta Movil.cmd en una red privada de confianza. Comparte la aplicación por HTTP en las interfaces de red del PC mientras la consola esté abierta. Si Windows pide acceso, limítalo a la red privada. Abre en el teléfono la dirección «Movil» de tu misma wifi. No requiere publicar el proyecto. El audio se procesa en el dispositivo que abre la web. En este modo los conectores opcionales están desactivados. Demucs transfiere unos 181 MB del ordenador al navegador al usarlo por primera vez y necesita bastante memoria. Para canciones largas se recomienda el ordenador.

## Primera mezcla

1. Reproduce la demo o importa varias canciones a la vez. La primera importación sustituye las pistas de muestra. Al añadir voz se conserva la base.
2. En cada selector Todo, elige la parte. Demucs estima bajo, voces, batería y otros. La instrumental resta las voces. Otros puede contener varios instrumentos juntos. Para combinar dos partes, usa **Separar en pistas** y selecciona las dos.
3. Pulsa los tres puntos para ajustar el inicio, transponer, filtrar o eliminar. Añadir voz activa un filtro de graves y compresión. La estimación compara la nota predominante con la primera pista activa que no se llame Ritmo. Revisa la sugerencia antes de aplicar. El cambio de tono es global y puede introducir artefactos.
4. Prueba «equilibrar niveles», «una tras otra», «superponer», «sube pista 1 y baja pista 2». Las reglas operan sobre las partes ya seleccionadas. No sincronizan los golpes de canciones con distintos tempos.
5. En Creación, prueba «house a 120 bpm sin bajo». El secuenciador sintetiza ocho compases. Toma la nota estimada de la primera pista activa que no sea de voz. Puedes silenciar la referencia después. 
6. Analizar estima pico y nivel medio. Guarda la sesión antes de cerrar o recargar. WAV conserva audio sin comprimir. MP3 reduce el tamaño.

## Motores opcionales en el PC

- Mezcla con Ollama. Instala Ollama, descarga el modelo mediante `ollama pull qwen2.5:3b` y comprueba que el servicio esté en 127.0.0.1, puerto 11434. El modelo recibe el texto, nombres, niveles, partes, inicios y duraciones. Revisa los cambios que aplique.
- Creación con [ACE-Step 1.5](https://github.com/ACE-Music/ACE-Step-1.5/blob/main/docs/en/API.md). Sigue su instalación para tu hardware y arranca su API local en 127.0.0.1, puerto 8001, sin clave y sin exponerla a la red. Se piden 30 segundos y se pasa la primera pista activa no vocal como referencia WAV, excepto en la demo. El servidor de IA puede conservar archivos temporales. 
- Estos dos conectores son experimentales. Los modelos opcionales se instalan por separado y requieren memoria, disco y tiempo de cómputo. La aplicación no cobra por uso ni requiere cuenta.

## Código y recursos

Consulta el [mapa del proyecto](../README.md) para localizar el código de cada función y sus dependencias.



## Portada y referencias

Pulsa Comenzar para acceder al estudio. El logo vuelve al inicio sin cerrar la sesión. La barra se oculta al abrir una sesión y vuelve con el menú superior. El tema y las referencias se guardan en este navegador.

En Importar puedes cargar audio editable o pegar direcciones de YouTube, Spotify y SoundCloud. En Referencias puedes escuchar el contenido permitido por cada plataforma o abrirlo en su web. Al pulsar Escuchar se contacta con el proveedor externo. Si tienes un enlace corto, abre la página y copia la dirección completa. Usar archivo permite elegir una copia local para mezclar. Los enlaces no se incluyen en el audio exportado.

## Buscar y añadir canciones

1. Abre una sesión y pulsa **Importar** o **Añadir canciones**. Elige la fuente y busca por artista o título. Pega una URL HTTPS directa a un archivo MP3, WAV, FLAC, M4A, OGG, Opus, AIFF, AAC o WebM y pulsa **Importar audio**. El servidor de origen debe permitir la lectura desde el navegador (CORS) sin redirecciones ni credenciales. Se admiten archivos de hasta 80 MB y 30 minutos que el navegador pueda decodificar. Para escuchar antes de añadir, usa **Referencias** con enlaces de plataformas.
2. Pulsa el icono de reproducción para escuchar. **Guardar referencia** conserva el enlace. **Añadir a la mezcla** incorpora el audio a la sesión sin generar una copia en Descargas. La primera importación reemplaza la demo.
3. La sesión se guarda automáticamente en el navegador cada tres segundos si ha cambiado y el editor está libre. **Guardar** permite hacerlo al instante. Si dos pestañas guardan cambios sobre la misma versión, Surco conserva una copia independiente. La web y el servidor local guardan las sesiones por separado.

4. En navegadores de escritorio compatibles, pulsa **Guardar copia en carpeta** y autoriza una ubicación. Surco crea carpetas por sesión y fuente, por ejemplo `Surco/Mezcla 001/Enlace`. Copia el audio importado en su formato original con un identificador para evitar sobrescrituras. **Desactivar copias** conserva los archivos existentes. Si se pierde el permiso, vuelve a elegir la carpeta. Las copias contienen audio, no los ajustes del proyecto.

En Windows, abre **Abrir.cmd** con el ejecutable verificado en **tools/yt-dlp.exe**. En **127.0.0.1:4267** puedes buscar dentro de Surco en YouTube y SoundCloud e importar audio público autorizado de hasta 30 minutos y 80 MB si existe un formato compatible. La consulta se envía al proveedor seleccionado. No se usan cuentas ni cookies. El servidor no admite enlaces arbitrarios ni conexiones desde la wifi para estas operaciones.

**Audio abierto** busca en Wikimedia Commons en todas las versiones. Abre el título para consultar la fuente, la autoría y la licencia antes de reutilizar el audio. La fuente de cada importación se anota en el historial del asistente.

En la web alojada y en iOS, las búsquedas de YouTube y SoundCloud abren la plataforma. Los enlaces se pueden escuchar y guardar como referencias. Spotify funciona de esa misma forma en todas las versiones.

## Descargar audio de YouTube en Windows

Abre Surco en http://127.0.0.1:4267 desde el ordenador. En Importar, guarda un enlace de YouTube y elige Descargar. Selecciona MP3 a 192 kbps o WAV y pulsa Descargar e importar. Se guarda una copia mediante el navegador y se añade la pista decodificada a la sesión sin volver a comprimirla. Si el navegador bloquea el guardado, pulsa Guardar otra vez. La primera importación sustituye a la demo conservando las voces añadidas.

Usa únicamente vídeos propios o autorizados para descarga. El servicio local solicita el audio público a YouTube. No usa cuentas ni cookies de sesión. Quedan fuera los directos, los vídeos de más de 30 minutos, las fuentes de audio de más de 80 MB y los vídeos que exijan identificación. La disponibilidad puede cambiar. La descarga está desactivada desde otros dispositivos de la red. El WAV puede ocupar bastante más que el original.

La utilidad para Windows en tools/yt-dlp.exe procede de https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12 . Consulta su licencia y componentes en https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE . Surco comprueba el SHA-256 de la versión admitida antes de ejecutarla. Consulta la [guía de seguridad](seguridad.md) antes de cambiarla.

## Sesiones y separación

Tras Comenzar elige Mezcla o Creación. Abre una sesión, crea una en blanco o usa la demo. Edita el nombre en la barra superior. Guarda con Guardar o Ctrl+S. Surco también guarda la sesión actual antes de cambiar de colección o crear otra. Las sesiones incluyen el audio, sus ajustes y el historial de indicaciones en IndexedDB, dentro de este navegador y dirección. No se sincronizan entre dispositivos. Borrar los datos del sitio borra los proyectos. Exporta una copia de tu mezcla para conservarla aparte.

Pulsa Separar en pistas en la barra de transporte o en el menú de tres puntos de la canción. Elige voces, bajo, batería u otros. La estimación indica el tamaño de las nuevas pistas en memoria, sin incluir Demucs. Activa Mono para reducirlo a la mitad. La original se silencia al terminar y el resultado se guarda automáticamente. Para aislar una parte sin añadir pistas utiliza el selector Todo. La separación se ejecuta en segundo plano en ventanas solapadas de 7,8 segundos. Cancelar detiene el proceso y mantiene la pista de entrada. El modelo y las pistas finales siguen necesitando memoria, especialmente en canciones largas. La adaptación de demucs-web en web/vendor/demucs/processor.js evita ventanas innecesarias y libera los tensores de cada paso.

En Referencias puedes buscar por título, canal, carpeta o notas. Pulsa la estrella para marcar una favorita o la carpeta con engranaje para organizarla. Los títulos y canales de YouTube se consultan en YouTube y se guardan en este navegador. Las miniaturas y la reproducción requieren conexión. Las carpetas de referencias son independientes de las sesiones.

## Biblioteca y copias editables

Busca por título, ID, género, carpeta, modo o BPM. En el botón de organización de cada fila puedes duplicar, descargar una copia editable o mover la sesión a la papelera. Restaurar recupera el proyecto. Eliminar definitivamente libera su audio de este navegador tras confirmar.

**Descargar .surco** recoge las pistas guardadas, sus ajustes y el historial del asistente en un solo archivo sin comprimir. Puede ocupar bastante más que un MP3. Guarda este archivo en otro dispositivo y selecciona **Abrir .surco** en la biblioteca de destino. La importación asigna un ID nuevo y conserva la sesión original. Es una copia manual, sin sincronización automática. La biblioteca de enlaces y las preferencias del navegador quedan fuera del archivo.

**Proteger almacenamiento** pide al navegador conservar los datos cuando necesite liberar espacio. Puede rechazarlo. Si borras los datos del sitio o cambias de navegador, necesitarás la copia .surco.

## Cuentas y copias en la nube

En la web alojada, pulsa el icono de perfil en la biblioteca y elige **Entrar con ChatGPT**. La cuenta administradora se activa con su correo verificado. Desde ese perfil, genera por separado los enlaces reservados a Jaime y Ander. Cada persona debe abrir el suyo, iniciar sesión con su propia cuenta y pulsar **Aceptar invitación**.

Los enlaces se muestran una vez y caducan en siete días. Envíalos en privado. La primera persona que acepte un enlace válido desde una cuenta nueva obtiene esa plaza. Si pierdes un enlace pendiente, cancélalo y genera otro. Las invitaciones ordinarias siempre crean una cuenta normal.

| Perfil | Invitaciones ordinarias | Cuota inicial |
|---|---|---|
| Administración | Sin límite de plazas | 2 GiB |
| Cada fundador | Cinco entre aceptadas y pendientes | 1 GiB |
| Cuenta normal | Ninguna | 256 MiB |

La cuota se aplica a las copias guardadas en Surco, no al espacio del ordenador. Cancelar una invitación pendiente o dejar que caduque libera su plaza. Las aceptadas siguen contando.

En una sesión guardada, pulsa **Organizar → Guardar en nube → Subir copia**. La copia contiene audio, ajustes e historial del asistente. Las modificaciones posteriores siguen guardándose en el navegador. Cada subida ocupa espacio adicional. En **Mi cuenta → Mis copias** puedes recuperar una versión como sesión local independiente o borrar una copia, incluidas las subidas incompletas.

Cerrar la sesión de la nube no borra los proyectos locales. En equipos compartidos, usa perfiles de navegador distintos. Guarda además una copia .surco de los proyectos importantes.
