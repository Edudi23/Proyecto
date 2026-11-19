# Modelo de Datos (Borrador Inicial — PostgreSQL)

Este documento define las entidades mínimas necesarias para el MVP, priorizando la seguridad y evitando almacenar información financiera innecesaria.

> **Estado:** 🟡 Borrador pendiente de validación antes de crear migraciones en Django.

---

## 1. Entidades Propuestas

### `User` (Usuario — nativo de Django `auth_user`)
Almacena las credenciales de acceso de forma segura (contraseñas hasheadas por Django).
- `id`: PK
- `username` / `email`: Identificador único de acceso
- `password`: Hash seguro
- `date_joined`: Fecha de registro

### `ReconciliationSession` (Conciliación)
Representa cada ejercicio de cruce realizado por un usuario. Todo registro financiero cuelga de esta entidad y está vinculado a un `user_id`.
- `id`: PK
- `user`: FK -> `User` (obligatorio para aislar datos entre usuarios)
- `name`: Nombre o periodo de la conciliación (ej. *"Conciliación Octubre 2026"*)
- `status`: Estado (`DRAFT`, `COMPLETED`)
- `total_bank_amount`: Decimal — Suma total del extracto bancario
- `total_book_amount`: Decimal — Suma total del registro contable/ventas
- `discrepancy_amount`: Decimal — Diferencia neta detectada
- `matched_count`: Entero — Cantidad de movimientos conciliados
- `unmatched_count`: Entero — Cantidad de discrepancias pendientes
- `created_at`: Fecha y hora de creación

### `UploadedFile` (Archivo Cargado)
Metadatos de los archivos subidos por el usuario en cada sesión.
- `id`: PK
- `session`: FK -> `ReconciliationSession`
- `source_type`: Origen (`BANK` para extracto bancario, `ACCOUNTING` para registro interno)
- `original_filename`: Nombre del archivo subido (`.xlsx` o `.csv`)
- `row_count`: Cantidad de filas válidas procesadas
- `uploaded_at`: Fecha y hora de carga

### `Transaction` (Movimiento Financiero)
Cada fila normalizada extraída de los archivos para ejecutar el cruce y permitir la revisión manual.
- `id`: PK
- `session`: FK -> `ReconciliationSession`
- `source_type`: Origen (`BANK` o `ACCOUNTING`)
- `transaction_date`: Fecha del movimiento (`DateField`)
- `reference`: Código o referencia bancaria (`CharField`, opcional)
- `description`: Concepto o detalle del movimiento (`TextField`)
- `amount`: Monto del movimiento (`DecimalField(max_digits=14, decimal_places=2)`)
- `match_status`: Estado del cruce (`EXACT`, `HEURISTIC`, `DISCREPANCY`, `MANUAL_APPROVED`, `IGNORED`)
- `matched_with`: FK opcional a sí mismo (`Transaction`) para enlazar el par conciliado
- `confidence_score`: Entero (`0` a `100`) indicando nivel de certeza del emparejamiento

---

## 2. Reglas de Seguridad de Datos

1. **Aislamiento estricto:** Toda consulta en Django debe filtrar por `user=request.user`. Ningún endpoint o vista puede consultar una conciliación solo por su `id` sin verificar propiedad.
2. **Tipos numéricos exactos:** Usar siempre `DecimalField` (nunca `FloatField`) para montos monetarios y evitar errores de redondeo.
3. **Limpieza de archivos temporales:** `[Pendiente]` Definir si los archivos `.xlsx`/`.csv` originales se eliminan del disco inmediatamente después de extraer sus filas hacia la tabla `Transaction` (recomendado para reducir exposición de archivos sensibles).

---

## 3. Puntos Pendientes por Definir

- [ ] Confirmar si se requiere guardar el número de cuenta bancaria o solo un alias puesto por el usuario (se recomienda alias para no almacenar números de cuenta reales).
- [ ] Validar si un movimiento puede tener débitos y créditos en columnas separadas o una sola columna `monto` con signo positivo/negativo.