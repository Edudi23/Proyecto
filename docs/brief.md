# Brief del Proyecto — Conciliador Web Financiero

> **Alcance frente a implementación:** este brief conserva la visión y los objetivos deseados del producto; no significa que todas esas funciones ya existan. El frontend actual solo procesa CSV localmente y el backend todavía es un esqueleto. El estado implementado se describe en [README.md](../README.md) y en las [reglas actuales](./reglas_de_conciliaci_n_bancaria.md).

## 1. Problema
Las microempresas suelen cruzar manualmente sus extractos bancarios contra sus registros contables o de ventas en hojas de cálculo. Este proceso consume tiempo operativo y es propenso a errores humanos al detectar diferencias de montos, fechas o referencias.

## 2. Usuarios Objetivo
Dueños, administradores o encargados financieros de microempresas (con nivel técnico básico o intermedio) que necesitan validar sus movimientos bancarios de forma rápida, clara y segura.

## 3. Objetivos Medibles del MVP
1. Permitir que un usuario registrado cargue dos archivos (extracto bancario y registro contable/ventas en `.xlsx` o `.csv`) y obtenga el resultado del cruce en menos de 1 minuto.
2. Detectar automáticamente coincidencias exactas (Nivel 1) y posibles coincidencias con tolerancia básica (Nivel 2), separando claramente las discrepancias para revisión manual (Nivel 4).
3. Entregar una primera versión funcional conectando las 6 pantallas diseñadas en Figma: *Landing Page*, *Login*, *Sign Up*, *Dashboard Finance*, *Drag & Drop de archivos* y *Bank Reconciliation*.

## 4. Alcance

### Dentro del MVP
- Registro e inicio de sesión de usuarios (`Sign Up` y `Login`) con aislamiento de datos por cuenta.
- Panel principal (`Dashboard Finance`) con métricas resumidas del usuario.
- Carga y validación de archivos `.xlsx` y `.csv` mediante interfaz *Drag & Drop*.
- Motor de conciliación determinístico (Nivel 1 Exacto, Nivel 2 Heurístico básico y Nivel 4 Revisión manual).
- Persistencia en PostgreSQL de los datos esenciales necesarios para consultar conciliaciones previas.

### Fuera del MVP (Post-MVP)
- Asistencia con Inteligencia Artificial (Nivel 3) por presupuesto y complejidad inicial.
- Lectura de extractos bancarios en formato `.pdf`.
- Conexión directa con APIs bancarias.
- Despliegue en servidor productivo con dominio e IP pública (se abordará una vez validado el MVP en local).

## 5. Restricciones
- **Equipo y disponibilidad:** 2 desarrolladores trabajando en paralelo ("un poco de todo") con conocimientos base, fuera de horario laboral (después de las 5:00 p. m.) en ciclos de 1 a 2 semanas.
- **Presupuesto:** $0 durante la fase de desarrollo (uso exclusivo de herramientas gratuitas y ejecución local).
- **Seguridad y privacidad:** Manejo de información financiera sensible; requiere protección de credenciales, variables de entorno y consultas filtradas estrictamente por usuario autenticado.

## 6. Stack Tecnológico
- **Backend:** Python con Django.
- **Frontend:** HTML, CSS y JavaScript.
- **Base de datos e infraestructura local:** PostgreSQL ejecutado mediante Docker.
- **Diseño y gestión:** Figma, Trello y Git/GitHub.

## 7. Riesgos Identificados
- **Sobredimensionar la arquitectura:** Intentar implementar patrones avanzados o IA antes de tener un flujo básico funcional puede frenar el avance.
- **Curva de aprendizaje:** Configurar Docker, PostgreSQL y Django por primera vez requiere dividir el trabajo en tareas pequeñas y verificables.
- **Variabilidad de formatos:** Diferentes bancos exportan columnas y formatos de fecha/moneda distintos, por lo que es indispensable definir una estructura mínima de columnas aceptadas.

## 8. Supuestos y Pendientes

- **Supuesto:** Las tareas se dimensionarán en bloques de 0.5 a 2 días efectivos para adaptarse al ritmo nocturno del equipo.
- **Pendiente 1:** Definir si se requiere procesar XLSX además del CSV actualmente soportado.
- **Pendiente 2:** Definir política de moneda, rango de fechas, saldos y variantes bancarias antes de afirmar compatibilidad con más extractos.
- **Pendiente 3:** Cerrar y revisar el modelo de datos, permisos por usuario y retención antes de crear migraciones o persistir información financiera.
- **Pendiente 4:** Completar autenticación, API, revisión manual, documentación legal y despliegue seguro antes de usar datos reales.
