# Conciliador bancario web

Aplicación para comparar movimientos de extractos bancarios con registros contables y facilitar la revisión de diferencias.

> **Estado actual:** el `frontend/` procesa archivos **CSV localmente en memoria en el navegador** (sin API ni persistencia). El `backend/` es un esqueleto inicial de Django/PostgreSQL mantenido separado por ahora ([DEC-04](./docs/decisiones.md)).

## Estado actual implementado (`frontend/`)

- El frontend es una aplicación estática de HTML, CSS y JavaScript. Procesa los archivos localmente en el navegador; todavía no persiste movimientos ni se conecta con el backend.
- La pantalla de registro es demostrativa: valida campos, pero no crea cuentas. El registro con Google/Microsoft no está conectado.
- La conciliación actual es 1:1 y heurística. No garantiza una coincidencia perfecta ni reemplaza la revisión contable.
- La interfaz acepta archivos `.csv` de hasta 5 MB por fuente. No admite `.xlsx`, `.xml` ni `.pdf`.
- El backend Django/PostgreSQL es una base inicial: aún no tiene API de conciliación, modelos de negocio ni autenticación funcional.
- Los términos y la política de privacidad son páginas provisionales y deben completarse antes de recopilar datos reales.
**Pendiente (no implementado aún):** soporte `.xlsx`/`.xml`/`.pdf`, API de conciliación, autenticación, persistencia en PostgreSQL, notas/aprobación manual y exportación.

## Formato CSV

Cada archivo debe tener encabezados, una fila de movimientos como mínimo y columnas de fecha y monto. `concepto` y `referencia` son opcionales, pero mejoran la identificación. También se admite una columna de tipo de movimiento para interpretar débitos y créditos sin signo. Se aceptan separadores coma o punto y coma.

Consulta [Reglas de lectura de archivos y conciliación](./docs/reglas-conciliacion.md) antes de preparar o probar archivos.

## Frontend

Requiere Node.js 20 o posterior y npm:

```powershell
cd frontend
npm ci
npm run dev
npm test
npm run check
npm run build
```

Vite incluye únicamente las páginas de registro, conciliación, términos y privacidad. El resultado se genera en `frontend/build/` y no se debe subir al repositorio.

## Backend local

Requiere Docker Compose. Copia `.env.example` a `.env` y genera valores únicos para `DJANGO_SECRET_KEY` y `DB_PASSWORD`; no dejes esos campos vacíos ni reutilices credenciales:

```powershell
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Usa valores distintos para `DJANGO_SECRET_KEY` y `DB_PASSWORD`. Luego inicia el esqueleto backend:

```powershell
docker compose up --build
docker compose exec backend python src/manage.py migrate
```

El backend se publica solo en `127.0.0.1:8000`; PostgreSQL no publica un puerto en el host. Django usa `DEBUG=false` por defecto. El servidor `runserver` del Compose es solo para desarrollo local, no para producción.

## Datos sensibles

- No guardes archivos financieros reales, claves ni contraseñas en Git.
- `.env` está excluido por `.gitignore`; comparte únicamente `.env.example`, sin valores secretos.
- La interfaz actual mantiene los movimientos en memoria hasta que se limpia o se recarga la página; no los envía al servidor.
- Antes de desplegar o recopilar información real, configura un servidor Django de producción, HTTPS, políticas legales aprobadas, controles de acceso, respaldos y retención de datos.

## Documentación

- [Brief del proyecto](./docs/brief_del_proyecto.md)
- [Modelo de datos preliminar](./docs/modelo_de_datos_borrador_inicial.md)
- [Reglas de conciliación](./docs/reglas_de_conciliaci_n_bancaria.md)
- [Plan de evolución del conciliador](./docs/plan_de_evolucion_del_conciliador.md)
- [Bitácora de decisiones técnicas](./docs/bit_cora_de_decisiones_t_cnicas.md)
