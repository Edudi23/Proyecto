# Conciliador bancario web

El repositorio contiene una interfaz estática para cargar extractos y registros contables CSV, y un esqueleto separado de Django/PostgreSQL. El frontend procesa los movimientos en memoria en el navegador; no hay API de conciliación ni persistencia en backend.

## Funcionalidad que existe

- Carga local por selector o *drag & drop* de CSV de hasta 5 MB por fuente.
- Validación de columnas, fechas, montos y formato de filas.
- Conciliación heurística 1:1, con estados para coincidencias, diferencias y movimientos sin contraparte.
- Filtros, búsqueda, métricas y detalle de evidencia del cruce.
- Limpieza de los datos, archivos, filtros y controles ingresados.

No se admiten XLSX/XML/PDF. Tampoco se registran notas o aprobaciones, se emparejan movimientos manualmente ni se realizan ajustes contables. Consulta las [reglas de conciliación](./reglas_de_conciliaci_n_bancaria.md) antes de usar archivos.

## Páginas incluidas en el build

`frontend/vite.config.js` declara cuatro entradas: `index.html`, `conciliacion.html`, `terminos-y-condiciones.html` y `politica-de-privacidad.html`. Vite empaqueta solo los CSS y JavaScript importados por estas páginas. Las pruebas, el backend, los documentos y el contenido de datos de ejemplo no forman parte del bundle.

## Comandos

```powershell
cd frontend
npm ci
npm run dev
npm test
npm run check
npm run build
```

El build se genera en `frontend/build/`, ignorado por Git.

## Seguridad y alcance

- No subir archivos financieros, `.env`, claves o contraseñas a Git.
- Las credenciales de Django y PostgreSQL se leen del entorno; `.env.example` no incluye secretos.
- En Compose, PostgreSQL no publica un puerto al host y el backend se limita a `127.0.0.1:8000`.
- Django usa `DEBUG=false` por defecto. El servidor `runserver` sigue siendo exclusivamente para desarrollo local.
- Las páginas de términos y privacidad son provisionales. No deben recopilarse datos reales hasta aprobar los textos y completar una arquitectura de producción segura.

El backend actual solo aporta configuración inicial y rutas administrativas de Django. Autenticación propia, modelos, API, aislamiento por usuario, almacenamiento, retención y despliegue productivo siguen pendientes.
