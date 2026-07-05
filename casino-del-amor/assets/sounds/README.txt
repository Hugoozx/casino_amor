ESTADO ACTUAL DE LOS SONIDOS
=============================

Ya integrados y funcionando (convertidos de tus .ogg a .mp3 para
máxima compatibilidad, incluyendo Safari/iOS):

  machine-start.mp3  -> se enciende la máquina (intro y bienvenida a Mariana)
  lever-down.mp3     -> la palanca empieza a bajar (dura ~3.19s: la animación
                        de la palanca se ajustó a esa duración real)
  lever-up.mp3        -> la palanca toca fondo y empieza a subir despacio
  reels-spin.mp3      -> gira en bucle mientras giran los rodillos y se
                        corta (con un pequeño fundido) justo cuando el
                        último rodillo se detiene
  reel-stop.mp3        -> se reproduce en cada uno de los 3 rodillos, con
                        variación aleatoria de volumen y velocidad para
                        que no suene idéntico las tres veces
  win.mp3              -> aparece un premio normal
  jackpot.mp3          -> aparece el jackpot
  hearts.mp3           -> comienza la lluvia de corazones

FALTA ESTE:

  background-music.mp3  -> música de fondo en loop, volumen inicial ~20%.
                           Este archivo NO llegó en el lote que enviaste
                           (solo llegaron los 8 efectos, no la música).
                           En cuanto lo coloques aquí con este nombre
                           exacto, empezará a sonar automáticamente tras
                           la primera interacción del usuario. No hace
                           falta tocar nada más del código.

Si necesitas reemplazar cualquiera de los 7 ya integrados, basta con
sobrescribir el archivo con el mismo nombre exacto.
