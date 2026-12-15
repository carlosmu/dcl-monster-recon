# Monster Recon V2 — Development Roadmap

## Contexto

Esta hoja de ruta está basada en el GDD original de Monster Recon V2 y en el scope posteriormente acordado con Decentraland Foundation.

El desarrollo debe completarse en cuatro semanas.

La prioridad inicial es reparar y reorganizar la UI existente de V1, teniendo en cuenta las nuevas funcionalidades de V2, antes de implementar mecánicas complejas.

Debemos reutilizar los sistemas existentes siempre que sea posible y mantener un enfoque de rolling release, publicando mejoras progresivamente cuando sean estables.

## Semana 1 — UI y fundamentos

### UI existente

- [x] Auditar todas las interfaces actuales. → [ui-audit-v2.md](ui-audit-v2.md)
- [x] Corregir problemas de escalado y posicionamiento.
- [x] Corregir superposición de ventanas.
- [x] Ocultar el HUD cuando corresponda.
- [x] Unificar el comportamiento de apertura y cierre de ventanas.
- [ ] Revisar legibilidad y controles en desktop y mobile.
- [x] Crear componentes visuales reutilizables.

### Navegación principal

- [x] Reorganizar el HUD y la navegación principal.
- [x] Preparar los siguientes accesos:
  - Collect
  - Codex
  - Battle
  - Rankings
  - Challenges
- [ ] Mantener una identidad visual consistente entre todas las pantallas.

### Selector de colecciones y niveles

- [x] Cambiar Play por Collect.
- [x] Preparar soporte para múltiples colecciones.
- [x] Incorporar navegación entre colecciones mediante flechas.
- [x] Mantener la estructura lineal de desbloqueo de niveles.
- [x] Mostrar progreso de cada colección.
- [x] Diferenciar niveles completados, disponibles y bloqueados.

### Memory Match

- [x] Rediseñar la interfaz del tablero.
- [x] Priorizar el tamaño y la visibilidad de las cartas.
- [x] Mejorar la visualización del temporizador.
- [x] Mejorar los indicadores de puntuación y progreso.
- [x] Mejorar el feedback de aciertos y errores.
- [x] Revisar la pantalla de nivel completado.
- [x] Revisar la experiencia de captura posterior al tablero.

### Monster Codex

- [x] Rediseñar la interfaz del Codex.
- [x] Preparar soporte para múltiples colecciones.
- [x] Mostrar monstruos descubiertos y pendientes.
- [x] Mostrar rareza, tipo y nivel.
- [x] Mostrar información y descripción de cada monstruo.
- [x] Preparar los componentes para reutilizarlos en la selección de equipos.

### Definiciones técnicas

→ [data-v2.md](data-v2.md)

- [x] Revisar las estructuras de datos existentes.
- [x] Garantizar compatibilidad con los datos de jugadores de V1.
- [x] Definir estructuras para niveles de monstruos.
- [x] Definir estructuras para equipos de ataque y defensa.
- [x] Definir estructuras para resultados de combate.
- [x] Definir estructuras para estrellas y rangos.
- [x] Definir estructuras para desafíos semanales.

### Nueva colección

- [ ] Revisar la investigación cultural de CDS.
- [ ] Seleccionar dos o tres comunidades objetivo.
- [ ] Identificar referencias culturales y Bat Signals.
- [ ] Definir la cantidad de monstruos nuevos.
- [ ] Definir la identidad visual de la colección.
- [ ] Comenzar la producción de assets.

## Semana 2 — Sistema de combate

### Progresión de monstruos

- [x] Implementar niveles individuales para cada monstruo.
- [x] Incrementar el nivel mediante capturas duplicadas. (provisional: nivel = capturas, `levelFromCatches`)
- [x] Mantener los niveles permanentemente.
- [x] Asignar un tipo a cada monstruo:
  - Strength
  - Instinct
  - Focus

### Motor de combate

- [x] Implementar un sistema de combate independiente de la UI.
- [x] Implementar las relaciones entre tipos:
  - Strength vence a Instinct.
  - Instinct vence a Focus.
  - Focus vence a Strength.
- [x] Implementar resolución de enfrentamientos del mismo tipo mediante niveles.
- [x] Implementar reglas de empate.
- [x] Resolver tres enfrentamientos por combate.
- [x] Determinar el ganador automáticamente.
- [x] Garantizar que un mismo resultado pueda reproducirse posteriormente.

El jugador selecciona y ordena sus monstruos antes del combate. No realiza acciones durante el enfrentamiento.

### Selección de equipos

- [x] Crear la interfaz de selección de monstruos.
- [x] Implementar equipos de tres monstruos.
- [x] Permitir modificar el orden de los monstruos.
- [x] Implementar equipo de ataque.
- [x] Implementar equipo de defensa.
- [x] Validar las restricciones de composición.
- [x] Guardar ambos equipos persistentemente.

### Interfaz de combate

- [x] Mostrar ambos equipos enfrentados.
- [x] Mostrar las cartas inicialmente ocultas.
- [x] Revelar progresivamente los enfrentamientos.
- [x] Mostrar tipos y niveles.
- [x] Mostrar el ganador de cada enfrentamiento.
- [x] Mostrar el resultado final.
- [x] Añadir animaciones y efectos básicos.

### PvP asíncrono

- [x] Implementar almacenamiento de equipos defensivos.
- [x] Crear selector de rivales.
- [x] Mostrar nombre, rango y posición semanal del rival.
- [x] Mantener oculto el equipo defensivo.
- [x] Permitir seleccionar un equipo atacante.
- [x] Resolver el combate sin que el defensor esté conectado.
- [x] Registrar el resultado para ambos jugadores.
- [x] Limitar los enfrentamientos contra un mismo rival a uno por día.
- [x] Evitar duplicación de resultados y recompensas. (el límite diario se reserva antes de resolver; las recompensas aún no existen)
- [x] Preparar defensas iniciales para evitar un selector vacío. (Training Scout, rival de práctica fijo)

### Historial

- [x] Registrar combates realizados y recibidos.
- [x] Mostrar rival, resultado y fecha.
- [x] Mostrar resultados individuales de los tres enfrentamientos.
- [x] Preparar la posibilidad de reproducir el combate.

### Playtest 1

Guía y checklist: `design/playtest-1.md`. Build deployado en carlosmu.dcl.eth (rama `playtest-1`).

- [ ] Evaluar claridad de las reglas.
- [ ] Evaluar duración del combate.
- [ ] Evaluar profundidad estratégica.
- [ ] Evaluar balance entre niveles y tipos.
- [ ] Detectar errores de persistencia.
- [ ] Recopilar feedback.

## Semana 3 — Progresión, onboarding y retención

### First-session experience

- [x] Revisar la experiencia inicial desde el spawn. (fuera de la zona de juego, "Walk into the camp to start collecting" en lugar de COLLECT)
- [x] Hacer evidente el primer objetivo.
- [x] Explicar la relación entre colección y combate.
- [x] Implementar un tutorial interactivo de combate. (panel de bienvenida una vez por cuenta nueva; "How to battle" en Battle)
- [x] Utilizar monstruos temporales durante el tutorial.
- [ ] Completar el tutorial dentro de los primeros dos minutos.
- [x] Guiar al jugador hacia la captura de sus propios monstruos.
- [ ] Eliminar pasos innecesarios y tiempos de espera.

### Estrellas y rangos

- [x] Implementar estrellas de combate.
- [x] Implementar ganancias por victorias.
- [x] Implementar pérdidas por derrotas.
- [x] Implementar rangos persistentes.
- [x] Implementar ascensos y descensos.
- [x] Mostrar el progreso hacia el siguiente rango.

Las estrellas de combate deben permanecer independientes de los puntos de Memory Match.

### Battle Leaderboard

- [x] Crear ranking semanal de combate.
- [x] Separar rankings según rango competitivo.
- [x] Implementar reinicio semanal.
- [x] Mantener rangos y niveles permanentes.
- [x] Mantener los rankings de Memory Match existentes.

### Weekly Challenges

- [x] Crear un sistema reutilizable de desafíos.
- [x] Implementar seguimiento de objetivos.
- [ ] Implementar recompensas. (por ahora solo progreso; recompensa a definir)
- [x] Implementar reinicio semanal.
- [x] Crear una interfaz de progreso.

Posibles desafíos:

- Completar tres niveles de Memory Match.
- Capturar cinco monstruos.
- Completar un tablero sin errores.
- Participar en tres combates.
- Ganar dos combates.

Los desafíos de colección y combate deben ser independientes para permitir que los jugadores exclusivamente solitarios también obtengan recompensas.

### Rivalidades

- [x] Mostrar los ataques recibidos mientras el jugador estaba desconectado.
- [x] Destacar nuevos resultados defensivos.
- [x] Permitir desafiar nuevamente a un rival.
- [x] Mostrar resultados y estadísticas relevantes.

### Nueva colección

- [ ] Finalizar modelos y texturas.
- [ ] Crear imágenes para las cartas.
- [ ] Definir nombres.
- [ ] Asignar rarezas.
- [ ] Asignar tipos.
- [ ] Escribir descripciones del Codex.
- [ ] Integrar referencias culturales identificables.
- [ ] Integrar la colección en Memory Match.
- [ ] Integrar la colección en el Codex.
- [ ] Integrar los monstruos en el sistema de combate.

La colección estará inspirada principalmente en isópodos, arañas saltarinas y otras criaturas inusuales, manteniendo el estilo artístico de Monster Recon.

### Mobile

- [ ] Revisar controles táctiles.
- [ ] Revisar tamaño de cartas y botones.
- [ ] Revisar legibilidad.
- [ ] Revisar rendimiento.
- [ ] Revisar tiempos de carga.
- [ ] Probar en Moto G75 y Moto G41.

## Semana 4 — Pulido, testing y lanzamiento

### Game feel

- [ ] Mejorar animaciones de combate.
- [x] Generar anticipación antes de revelar resultados. (las cartas tiemblan antes de darse vuelta; pausa con "Final match-up!" si el combate sigue abierto)
- [x] Destacar victorias inesperadas. ("Upset!" en dorado y sonido de captura al ganar con menor nivel total)
- [ ] Destacar enfrentamientos decisivos.
- [ ] Mejorar efectos visuales y sonoros.
- [ ] Incorporar varios temas musicales (ambiente y tablero) para que no suene siempre el mismo.
- [ ] Mejorar la presentación de capturas raras.
- [ ] Mejorar el feedback de progresión.
- [ ] Destacar hitos de colección.

### Streamability

Identificar y demostrar al menos tres momentos promocionales repetibles.

- [ ] Captura de un monstruo especialmente deseable.
- [ ] Victoria inesperada contra un oponente más fuerte.
- [ ] Enfrentamiento final ajustado.
- [ ] Completar un hito de colección.
- [ ] Grabar material promocional.
- [ ] Crear clips específicos para las comunidades objetivo.
- [ ] Crear clips generales sobre colección y combate.

### Playtest 2

- [ ] Evaluar la experiencia de nuevos jugadores.
- [ ] Verificar el tutorial durante los primeros dos minutos.
- [ ] Verificar PvP asíncrono sin otros jugadores conectados.
- [ ] Verificar desafíos semanales.
- [ ] Verificar progresión.
- [ ] Verificar la nueva colección.
- [ ] Verificar todas las interfaces.
- [ ] Evaluar desktop y mobile.
- [ ] Evaluar los momentos promocionales.

### Estabilidad y deployment

- [ ] Corregir errores detectados.
- [ ] Verificar compatibilidad con datos de V1.
- [ ] Verificar persistencia.
- [ ] Verificar seguridad de resultados y recompensas.
- [ ] Revisar rendimiento general.
- [ ] Realizar backups.
- [ ] Publicar la versión estable.
- [ ] Verificar funcionamiento en producción.

### Audience Acquisition Experiment

- [ ] Preparar materiales promocionales generales.
- [ ] Preparar materiales dirigidos a comunidades específicas.
- [ ] Priorizar publicidad en desktop.
- [ ] Mantener oportunidades de conversión mobile.
- [ ] Coordinar el experimento con Creator Success.

## Mesas de combate

Decidido el 2026-12-13: el combate pasa de a poco a las mesas de `fight_tables` (hijas del contenedor en el Creator Hub; objetivo ~10), para que los demás jugadores vean las peleas. La selección sigue en UI 2D (mobile).

- [x] Pelear solo parado en una mesa (TriggerArea + indicador flotante; la pelea se sigue viendo en la UI).
- [ ] El servidor reserva la mesa durante la pelea (libre / ocupada, visible para todos).
- [ ] Mostrar la pelea en 3D sobre la mesa para los demás jugadores.

### Pelea por rondas

Decidido el 2026-12-13 (sale de "Fuera del scope: ataques manuales"):

- Se elige la carta en cada una de las 3 rondas, sin equipo de ataque guardado. Cada pelea usa un monstruo de cada tipo, de cualquiera de los capturados (con varios Instinct se elige cuál).
- Las cartas del rival se ven de a una: la de la ronda actual, antes de elegir, con cómo saldría; las siguientes quedan boca abajo del todo (decidido el 2026-12-15 tras el playtest 1: elegir a ciegas se sentía como azar, pero ver las tres de entrada quitaba la sorpresa).
- El selector dice si cada rival es fácil, parejo, difícil o imposible para los mejores monstruos del jugador (uno de cada tipo): de los 6 órdenes posibles, cuántos ganan y cuántos pierden.
- Mínimo para pelear y para defender: 3 monstruos, uno de cada tipo. Un monstruo puede estar en la defensa y también usarse para atacar.
- Mano de cartas abajo (donde está FIGHT), rondas en la ventana de arriba. UI 2D.
- Nivel = número del monstruo (tomate 1 … 20). Las veces que se capturó son sus **capturas**. Cada ronda: gana el mayor nivel, con +5 para el tipo fuerte (decidido el 2026-12-14; antes el tipo ganaba siempre); a igual nivel, más capturas. Pelea empatada en rondas: suma de niveles.

- [x] Servidor: pelea por pasos (empezar, jugar ronda x3, cerrar) con orden del rival oculto.
- [x] Cliente: mano de cartas abajo y rondas arriba.
- [x] Quitar el equipo de ataque.
- [ ] Adaptar el tutorial de combate.

## Decisiones pendientes

Estas decisiones deben resolverse durante la primera semana:

- ~~Cantidad de monstruos necesarios para comenzar a combatir.~~ Decidido: 3, uno de cada tipo (ver "Pelea por rondas").
- Restricciones de composición de equipos.
- ~~Posibilidad de reutilizar monstruos entre ataque y defensa.~~ Decidido: sí (ver "Pelea por rondas").
- Fórmula de progresión mediante capturas duplicadas.
- Reglas definitivas de desempate.
- Profundidad estratégica del combate.
- Cantidad de estrellas ganadas y perdidas.
- Nombres y umbrales de rangos.
- Recompensas semanales.
- Cantidad de resultados almacenados en el historial.
- Cantidad de monstruos de la nueva colección.

## Stretch Goals

Implementar únicamente si las funcionalidades obligatorias están completas y estables.

- [ ] PvP presencial en tiempo real.
- [ ] Mesas de combate interactivas. (pasó al scope: ver "Mesas de combate")
- [ ] Visualización de combates para espectadores. (pasó al scope: ver "Mesas de combate")
- [ ] Replays animados del historial.
- [ ] Efectos visuales adicionales.

## Fuera del scope

- Habilidades especiales de monstruos.
- Equipamiento.
- Cartas de acción coleccionables.
- Sistemas complejos de deck-building.
- Ataques manuales durante el combate. (excepto elegir la carta de cada ronda: ver "Pelea por rondas")
- Sistemas independientes de entrenamiento.
- Intercambio de monstruos entre jugadores.
- Modelos y animaciones 3D exclusivos para combate.
- Múltiples colecciones nuevas durante V2.

## Criterios de aceptación de V2

- [ ] Los nuevos jugadores comprenden rápidamente la relación entre colección y combate.
- [ ] Existe un momento satisfactorio durante los primeros dos minutos.
- [ ] Los jugadores pueden combatir sin otros usuarios conectados.
- [ ] Los monstruos tienen progresión persistente.
- [ ] Existe una competición asíncrona recurrente.
- [ ] Existen desafíos semanales independientes de colección y combate.
- [ ] Existe una nueva colección con referencias culturales identificables.
- [ ] Existen al menos tres momentos promocionales repetibles.
- [ ] Todas las mecánicas principales funcionan en desktop y mobile.
- [ ] Se conserva el progreso de los jugadores de V1.

El PvP presencial no es un requisito para la aprobación de V2.

## Estrategia de desarrollo

- Priorizar la reparación de la UI existente.
- Reutilizar componentes y sistemas de V1.
- Evitar complejidad innecesaria.
- Separar la lógica de juego de la presentación visual.
- Implementar funcionalidades de forma incremental.
- Mantener compatibilidad con los datos existentes.
- Utilizar Git para versionado y rollback.
- Probar cambios potencialmente destructivos en un World separado.
- Publicar progresivamente las funcionalidades estables.
- No comprometer la estabilidad de la versión pública.

## Instrucciones para comenzar

Antes de modificar código:

1. Analizar la estructura actual del proyecto.
2. Identificar los sistemas y componentes existentes.
3. Comparar la implementación actual con esta hoja de ruta.
4. Identificar qué componentes pueden reutilizarse.
5. Detectar dependencias y posibles problemas.
6. Comenzar exclusivamente con la primera tarea: auditoría de la UI actual.
7. Trabajar una tarea a la vez.
8. Mantener actualizada esta lista de tareas.
9. No implementar funcionalidades fuera del scope sin aprobación.
10. No tomar decisiones de diseño pendientes sin consultarme.
