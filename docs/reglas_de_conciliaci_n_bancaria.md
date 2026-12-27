# Reglas de lectura de archivos y conciliación

Este documento es la **única fuente de verdad** para la importación y el emparejamiento de movimientos. Separa lo que **corre hoy en el navegador** (Parte A) del **contrato objetivo del backend** (Parte B).

---

## Parte A — Estado actual implementado (`frontend/`)

La importación se procesa localmente en memoria en el navegador; no se envía al backend ni se guarda en el almacenamiento local.

### A.1. Archivos admitidos hoy
- Solo **`.csv`**, hasta **5 MB por archivo**, delimitador `,` o `;`.
- Se admiten comillas, comillas escapadas y saltos de línea dentro de un campo. Si una fila es inválida, se rechaza la importación completa (sin cargas parciales).
- `.xlsx`, `.xml` y `.pdf` no están soportados.

### A.2. Columnas CSV admitidas
| Campo lógico | Necesario | Encabezados admitidos (alias) |
| :--- | :--- | :--- |
| Fecha | Sí | `fecha`, `date`, `fecha_movimiento`, `fecha_registro` |
| Monto | Sí | `monto`, `valor`, `amount`, `importe`, `total` |
| Concepto | Recomendado | `concepto`, `descripcion`, `description`, `detalle`, `memo` |
| Referencia | Recomendado | `referencia`, `reference`, `documento`, `id`, `numero_documento` |
| Tipo / dirección | Recomendado si no hay signo | `tipo_movimiento`, `tipo_de_movimiento`, `naturaleza`, `tipo`, `debe_haber`, `debit_credit` |

- **Fechas:** `YYYY-MM-DD`, `YYYY/MM/DD`, `DD-MM-YYYY` y `DD/MM/YYYY`.
- **Montos:** se normalizan a **centavos enteros** (acepta `18.000`, `18,000`, `$ -185.000,00`, `1.234,56`, `1,234.56`). Se rechazan valores vacíos, separadores ambiguos o más de 2 decimales.
- **Signo:** `débito/retiro/egreso/cargo/salida` es negativo; `crédito/depósito/ingreso/abono/entrada` es positivo.
- **Metadatos de cuenta (extracto):** `banco`, `entidad_bancaria`, `entidad`, `nombre_banco`, `banco_origen` y `tipo_cuenta`, `tipo_de_cuenta`, `producto_bancario`, `producto`.

### A.3. Reglas de cruce actuales
- Emparejamiento **1:1**. Referencia sin distinguir mayúsculas/minúsculas.
- Una referencia única en ambas fuentes propone pareja; si está repetida, exige evidencia adicional.
- Sin referencia coincidente: candidato si el monto coincide y además la fecha está a **≤ 2 días** o la similitud de concepto es **≥ 50 %**.
- Puntaje de ordenamiento: monto (`50`), referencia (`35`), cercanía de fecha (hasta `15`) y similitud de concepto (`10`). Es una **puntuación heurística**, no una probabilidad.
- **Estados visibles hoy:** `Conciliado` (mismo monto), `Diferencia` (pareja con distinto monto), `Sin contable` (solo extracto) y `Sin banco` (solo libro). Los dos últimos aparecen en **Pendientes**.

### A.4. Prueba manual con fixtures
Ubicación: `frontend/tests/fixtures/` (`extracto-prueba.csv` y `libro-contable-prueba.csv`).
- **Esperado:** 1 Conciliado (`REF-001`: $150.000), 1 Diferencia (`REF-002`: $25.000 vs $20.000 = $5.000), 1 Sin contable (`REF-003`: $500.000) y 1 Sin banco (`REF-004`: $75.000).
- **Totales netos de control:** Extracto `$325.000`, Libro `-$245.000`, `33 %` conciliado (1 de 3 movimientos bancarios).

---

## Parte B — Contrato objetivo del backend MVP (Django)

Evolución acordada en [DEC-05](./decisiones.md) y [DEC-06](./decisiones.md) sobre el mismo contrato CSV de la Parte A:

- **Nivel 1 (`EXACT`, confianza `100`):** monto exacto, fecha exacta y `reference` normalizada **no vacía y única** en cada lado. Si hay duplicados, se bloquean en `DISCREPANCY` (no caen a Nivel 2).
- **Nivel 2 (`HEURISTIC_SUGGESTED`, puntaje `70–100`):** monto exacto, ventana `±3 días` (`date_tolerance_days`), similitud `≥ 70 %` (`similarity_threshold`) y **desempate bidireccional** (menor distancia en días, luego mayor similitud; empate real a `DISCREPANCY`).
- **Caso `Diferencia`:** misma referencia única con monto distinto se enlaza en `matched_with` manteniendo `match_status = DISCREPANCY`.
- **Nivel 4 (Revisión manual):** confirmar sugerencias, emparejar manualmente (`MANUAL_MATCHED`), marcar como comisión/ajuste (`BANK_FEE_ADJUSTMENT`) o en tránsito (`PENDING_NEXT_PERIOD`) con nota en `audit_note` y traza en `AuditLog`.

### Equivalencia de estados (`frontend/` vs. backend)
| Estado en `frontend/` | Representación en `modelo-datos.md` |
| :--- | :--- |
| **Conciliado** | `EXACT`, `HEURISTIC_SUGGESTED` (confirmado) o `MANUAL_MATCHED` |
| **Diferencia** | `DISCREPANCY` con `matched_with != NULL` |
| **Sin contable** | `DISCREPANCY` con `matched_with == NULL` y `source_type = BANK` |
| **Sin banco** | `DISCREPANCY` con `matched_with == NULL` y `source_type = ACCOUNTING` |
| *(Solo backend Nivel 4)* | `BANK_FEE_ADJUSTMENT` y `PENDING_NEXT_PERIOD` |
