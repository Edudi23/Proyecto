# Resumen de revisión de seguridad

## Alcance

Se revisaron la configuración de Django y Docker Compose, además del procesamiento local de archivos CSV en el frontend. La revisión no encontró vulnerabilidades accionables en el renderizado de los datos CSV. Los hallazgos de configuración identificados inicialmente fueron corregidos.

## Hallazgos

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟠 HIGH | `docker-compose.yml`, `backend/src/config/settings.py` | `docker-compose.yml:6-9,18-25`; `settings.py:25-27,82-95` | **Corregido.** La configuración inicial incluía credenciales predeterminadas y exponía PostgreSQL mediante un puerto del host. Ahora las credenciales se exigen por variables de entorno y PostgreSQL no publica puertos; el backend se enlaza a `127.0.0.1` en el host. | 9/10 |
| 2 | 🟡 MEDIUM | `backend/src/config/settings.py`, `docker-compose.yml` | `settings.py:29`; `docker-compose.yml:18-23` | **Corregido.** Django podía ejecutarse con `DEBUG` habilitado y el servicio quedaba accesible desde interfaces externas. `DEBUG` es falso por defecto y el puerto publicado del backend queda limitado a loopback. | 8/10 |

No quedan hallazgos críticos, altos o medios pendientes dentro del alcance revisado.

## Límites y recomendaciones

- `docker-compose.yml` usa `runserver`, que es solo para desarrollo. Antes de desplegar públicamente, debe reemplazarse por un servidor WSGI/ASGI de producción y configurarse TLS y controles de acceso.
- La aplicación frontend procesa CSV localmente y aún no implementa autenticación ni persistencia del producto; este informe no certifica una arquitectura de producción ni el tratamiento futuro de datos reales.
- Se validó la configuración de Compose, pero no se pudo ejecutar `manage.py check` ni levantar los contenedores porque Python y el daemon de Docker no estaban disponibles en el entorno de revisión.
