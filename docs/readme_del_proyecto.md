# Conciliador Bancario Web para Microempresas

Aplicación web diseñada para ayudar a micro y pequeñas empresas a automatizar el cruce entre sus extractos bancarios y sus registros contables o de ventas (`.xlsx` y `.csv`), detectando coincidencias y facilitando la revisión manual de discrepancias.

> **Estado del proyecto:** 🚧 **En desarrollo (MVP inicial)**. Actualmente contamos con el diseño de interfaz en Figma (6 pantallas), el tablero de planificación y la estructura base del repositorio.

---

## 🎯 Funcionalidades

### Versión actual en construcción (MVP)
- **Gestión de usuarios:** Registro (`Sign Up`), inicio de sesión (`Login`) y aislamiento de información por usuario.
- **Carga de archivos:** Subida intuitiva mediante arrastrar y soltar (*Drag & Drop*) de extractos bancarios y registros contables en formato `.xlsx` y `.csv`.
- **Motor de conciliación determinístico:**
  - **Nivel 1 — Coincidencia Exacta:** Cruce automático por monto exacto, fecha y referencia idéntica.
  - **Nivel 2 — Coincidencia Heurística:** Sugerencias de cruce por monto idéntico dentro de una ventana de días y similitud en la descripción.
  - **Nivel 4 — Revisión Manual:** Interfaz interactiva para aprobar, rechazar o resolver discrepancias manualmente.
- **Dashboard financiero:** Resumen visual con métricas clave del estado de las conciliaciones.

### Planificado para futuras versiones (Post-MVP)
- **Nivel 3 — Asistencia con IA:** Agrupaciones `1:N` y `N:1` y detección inteligente de comisiones bancarias.
- Lectura directa de extractos bancarios en formato `.pdf`.
- Despliegue en servidor productivo con dominio propio.

---

## 🛠️ Stack Tecnológico

- **Backend:** Python 3 y Django
- **Frontend:** HTML5, CSS3 y JavaScript
- **Base de datos:** PostgreSQL
- **Entorno local:** Docker y Docker Compose

---

## 📁 Estructura del Proyecto

> *Nota: Estructura objetivo para el MVP. Se actualizará a medida que se integre el avance inicial de `frontend/` con el proyecto Django.*

```text
proyecto-conciliador-web/
├── .env.example                # Plantilla de variables de entorno (sin secretos)
├── .gitignore                  # Exclusiones de control de versiones
├── docker-compose.yml          # Orquestación local de Django y PostgreSQL
├── Dockerfile                  # Imagen del contenedor backend
├── README.md                   # Documentación principal del proyecto
│
├── docs/                       # Documentación técnica y funcional del MVP
│   ├── brief.md                # Alcance, objetivos, riesgos y restricciones
│   ├── modelo-datos.md         # Diseño de tablas en PostgreSQL
│   ├── reglas-conciliacion.md  # Reglas de lectura de archivos y niveles de cruce
│   └── decisiones.md           # Bitácora de decisiones técnicas (ADRs)
│
├── frontend/                   # Maquetación y recursos visuales (HTML, CSS, JS)
│
└── backend/                    # Proyecto principal en Django (por configurar)
    ├── manage.py
    ├── requirements.txt
    ├── config/                 # Configuración global de Django (settings, urls)
    └── apps/
        ├── users/              # Autenticación y gestión de usuarios
        └── reconciliation/     # Carga de archivos, motor de cruce y dashboard
```

---

## 📚 Documentación Interna

Antes de programar nuevas funcionalidades, consulta los documentos base en la carpeta `docs/`:

- [Brief del Proyecto](./docs/brief.md)
- [Modelo de Datos](./docs/modelo-datos.md)
- [Reglas de Conciliación](./docs/reglas-conciliacion.md)
- [Bitácora de Decisiones](./docs/decisiones.md)

---

## 🚀 Instalación y Ejecución Local (Borrador)

*Los comandos exactos se confirmarán al finalizar la tarea de configuración de Docker y Django:*

1. **Clonar el repositorio:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd proyecto-conciliador-web
   ```

2. **Configurar variables de entorno:**
   ```bash
   cp .env.example .env
   ```

3. **Levantar los contenedores con Docker:**
   ```bash
   docker compose up --build
   ```

4. **Ejecutar migraciones iniciales de Django:**
   ```bash
   docker compose exec web python manage.py migrate
   ```

---

## 🤝 Acuerdos de Desarrollo

- **Seguridad:** Nunca subir archivos `.env`, contraseñas ni archivos financieros reales de prueba al repositorio.
- **Flujo en Git:** Trabajar en ramas cortas por tarea (`feature/nombre-tarea`) antes de integrar a `main`.
- **Estilo de código:** Seguir PEP 8 en Python y mantener funciones pequeñas y legibles.

---

## 👥 Autores

- **[Tu Nombre / Usuario GitHub]** — Desarrollo Full Stack
- **[Nombre de tu Compañero / Usuario GitHub]** — Desarrollo Full Stack