# Bitácora de Decisiones Técnicas (ADRs)

Registro breve de las decisiones clave tomadas durante la construcción del proyecto para mantener alineado al equipo.

---

## DEC-01: Stack tecnológico práctico (Django + HTML/CSS/JS)
- **Fecha:** Noviembre 2026
- **Contexto:** La plantilla inicial del repositorio mencionaba React, TypeScript y Clean Architecture multicapa, pero el equipo de 2 personas cuenta con bases iniciales y tiempo limitado fuera de horario laboral.
- **Decisión:** Utilizar **Python con Django** en el backend y **HTML, CSS y JavaScript** en el frontend.
- **Consecuencia:** Se reduce drásticamente la curva de aprendizaje y la complejidad de configuración, permitiendo construir funcionalidades completas de extremo a extremo más rápido.

## DEC-02: PostgreSQL ejecutado en Docker para entorno local
- **Fecha:** Noviembre 2026
- **Contexto:** Se requiere una base de datos robusta para manejar transacciones financieras y que ambos desarrolladores tengan exactamente el mismo entorno sin conflictos de instalación.
- **Decisión:** Usar **PostgreSQL** dentro de contenedores **Docker** (`docker-compose.yml`).
- **Consecuencia:** Facilita la paridad entre desarrollo local y un futuro despliegue en servidor, además de servir como práctica real de contenedores.

## DEC-03: Motor determinístico en el MVP (IA diferida a Post-MVP)
- **Fecha:** Noviembre 2026
- **Contexto:** El presupuesto de desarrollo es $0 y el objetivo principal es tener un producto funcional con las 6 pantallas diseñadas en Figma.
- **Decisión:** Implementar primero reglas determinísticas y revisión humana; dejar el **Nivel 3 (IA)** fuera del alcance inicial. El frontend actual solo implementa conciliación heurística 1:1, filtros y detalle; la aprobación/revisión manual aún no está disponible.
- **Consecuencia:** Cero costos en APIs externas de IA y mayor facilidad para probar y validar la exactitud matemática del conciliador.

## DEC-04: Mantener separado el frontend del backend por ahora
- **Fecha:** Noviembre 2026
- **Contexto:** El frontend actual es HTML/CSS/JavaScript estático y el backend Django todavía no ofrece API de conciliación, autenticación propia ni modelos financieros.
- **Decisión:** Mantenerlos separados por ahora. No conectar ni persistir información financiera hasta definir autenticación, aislamiento por usuario, permisos, retención y despliegue seguro.
- **Consecuencia:** La interfaz se compila y prueba de forma independiente con Vite y Node. El backend sigue siendo solo un esqueleto de desarrollo.