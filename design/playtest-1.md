# Playtest 1 — Guía y checklist

Build: rama `playtest-1`, mundo **carlosmu.dcl.eth** ("Monster Recon (Playtest)").
Cada jugador nuevo empieza con los primeros 6 monstruos (2 de cada tipo), así que Battle ya está desbloqueado.
El objetivo es evaluar el combate PvP asíncrono (equipos, rivales, peleas, historial, estrellas, rankings y challenges). La recolección (Memory Match) ya fue validada en V1.

## 1. Preparación

- [ ] Confirmar que el deploy de `playtest-1` está activo en carlosmu.dcl.eth.
- [ ] Probar con una cuenta propia nueva y confirmar que entra con 6 monstruos.
- [ ] Juntar **mínimo 3 jugadores**. Con menos, solo aparece el Training Scout y no hay PvP real.
- [ ] Cada jugador usa su propia wallet. Un jugador por cuenta.
- [ ] Ideal: al menos 1 jugador en **mobile** y el resto en desktop.
- [ ] Anotar en la tabla de la sección 6 el nombre de cada jugador, su plataforma y la hora de inicio.
- [ ] Hacer el playtest en dos sesiones separadas por al menos un día. La segunda sesión prueba la persistencia y el límite diario.

## 2. Qué decirles a los jugadores

Decir lo mínimo, porque una de las cosas que medimos es si las reglas se entienden solas:

> "Es un juego de coleccionar monstruos y combatir con ellos. Ya tienen algunos monstruos. Entren, exploren y traten de ganar combates. Piensen en voz alta mientras juegan. No les voy a explicar nada; si se traban, díganlo."

No explicar el triángulo de tipos, las estrellas ni los equipos hasta el final.

## 3. Guion de tareas

Pedir las tareas de a una. Para cada tarea, anotar si la completó, cuánto tardó y dónde se trabó.

**Sesión 1**

1. Abrir el Codex y decir qué tipo y qué nivel tiene uno de sus monstruos.
2. Armar y guardar el equipo de **defensa**.
3. Armar y guardar el equipo de **ataque**.
4. Pelear contra el Training Scout.
5. Pelear contra un rival real.
6. Explicar con sus palabras por qué ganó o perdió.
7. Ver el historial y repetir (Replay) un combate.
8. Abrir Rankings → Battle y decir en qué rango y posición está.
9. Abrir Challenges y decir qué le falta para completar uno.
10. Juntar al menos un monstruo nuevo (Memory Match) y volver a armar un equipo con él.

**Sesión 2 (otro día, después de las 10:00 UTC)**

11. Entrar y confirmar que equipos, estrellas, historial y monstruos siguen iguales.
12. Ver si recibió ataques mientras no estaba (badge rojo en Battle, filas NEW).
13. Usar Revenge contra quien lo atacó.
14. Atacar otra vez a un rival que ya atacó en la sesión 1 (el límite diario se reinicia).

## 4. Checklist de observación

Marcar durante la sesión. Cada bloque corresponde a un ítem de "Playtest 1" del roadmap.

### Claridad de las reglas

- [ ] Encuentra el botón Battle sin ayuda.
- [ ] Entiende la diferencia entre equipo de defensa y de ataque.
- [ ] Entiende que mover un monstruo de un equipo al otro deja un hueco ("X moved from Attack.").
- [ ] Entiende por qué "Find a rival" está bloqueado cuando lo está.
- [ ] Deduce el triángulo de tipos (Strength / Instinct / Focus) mirando los combates.
- [ ] Entiende que el nivel sale de las capturas de ese monstruo.
- [ ] Entiende las estrellas (+3 al ganar, −1 al perder, 0 al empatar) y el rango.
- [ ] Entiende por qué no puede atacar dos veces al mismo rival el mismo día.
- [ ] Entiende el badge rojo y las filas NEW del historial.
- Preguntas que hizo (anotarlas literalmente):

### Duración del combate

- [ ] Medir con cronómetro cuánto dura un combate completo, desde "Find a rival" hasta el resultado.
- [ ] ¿Mira el combate completo o se aburre / quiere saltarlo?
- [ ] ¿La revelación automática va a buen ritmo (ni muy lenta ni muy rápida)?
- [ ] ¿Usa Replay por iniciativa propia?
- Duraciones medidas:

### Profundidad estratégica

- [ ] ¿Piensa el orden de los monstruos o los pone al azar?
- [ ] ¿Cambia el equipo después de perder?
- [ ] ¿Elige rival por algún criterio (estrellas, posición, historial W-L)?
- [ ] ¿Arma la defensa pensando en quién lo va a atacar?
- [ ] ¿Siente que sus decisiones cambian el resultado, o que es suerte?

### Balance entre niveles y tipos

- [ ] ¿Algún tipo o monstruo aparece en casi todos los equipos?
- [ ] ¿El nivel pesa demasiado (siempre gana quien tiene más capturas)?
- [ ] ¿Hay demasiados empates?
- [ ] ¿Algún jugador ganó o perdió todos sus combates?
- [ ] Revisar al final: estrellas y W-L de cada jugador (sección 6).

### Errores de persistencia

- [ ] Los equipos guardados siguen igual al reentrar.
- [ ] Las estrellas y el rango siguen igual al reentrar.
- [ ] El historial muestra los mismos combates y Replay reproduce el mismo resultado.
- [ ] Los ataques recibidos sin estar conectado aparecen en la sesión 2.
- [ ] El progreso de Challenges se mantiene, y no avanza dos veces por la misma acción.
- [ ] El ranking semanal coincide con las estrellas de cada jugador.
- [ ] Ningún jugador perdió monstruos ni capturas.
- [ ] Anotar cualquier pantalla vacía, contador en 0 inesperado o botón que no responde, con hora y jugador.

### Mobile

- [ ] Los textos y las cartas se leen en el teléfono.
- [ ] Los botones de Battle, del picker y de las flechas se tocan bien.
- [ ] El combate no se traba ni baja de fluidez.

## 5. Preguntas finales (feedback)

Hacerlas al terminar la sesión 2, en este orden:

1. ¿Qué fue lo más divertido? ¿Y lo más aburrido?
2. ¿Hubo algo que no entendiste? ¿Cuándo lo entendiste, o nunca?
3. ¿Por qué crees que ganaste o perdiste tus combates?
4. ¿Volverías mañana a pelear? ¿Qué te haría volver?
5. Del 1 al 5: ¿qué tan justo te parecieron los combates?
6. Del 1 al 5: ¿qué tan largos te parecieron (1 = muy cortos, 5 = muy largos)?
7. ¿Qué cambiarías primero?
8. ¿Qué recompensa esperarías por completar un Weekly Challenge? (Sirve para decidir la tarea pendiente de recompensas.)

Después de las preguntas, explicar las reglas completas y preguntar: "¿Ahora que lo sabes, jugarías distinto?"

## 6. Registro de resultados

| Jugador | Plataforma | Combates (W-L-D) | Estrellas al final | Rango | Bloqueos / bugs | Notas |
|---|---|---|---|---|---|---|
| | | | | | | |
| | | | | | | |
| | | | | | | |

## 7. Después del playtest

- [ ] Pasar los hallazgos a `design/roadmap-v2.md`: marcar los ítems de "Playtest 1" y abrir tareas nuevas para lo que haya que cambiar.
- [ ] Separar lo que es bug (arreglar ya) de lo que es diseño (decidir antes de First-session experience).
- [ ] Usar las respuestas sobre claridad para definir el tutorial de combate.
