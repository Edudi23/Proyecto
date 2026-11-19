# Reglas de Lectura de Archivos y Conciliación (MVP)

Este documento establece qué formatos acepta el sistema, cómo se limpian los datos y bajo qué criterios se emparejan los movimientos.

> **Estado:** 🟡 Borrador pendiente de validación con archivos de ejemplo reales.

---

## 1. Formatos y Estructura de Entrada (MVP)

- **Extensiones permitidas:** `.xlsx` (Excel) y `.csv` (valores separados por coma o punto y coma).
- **Tamaño máximo sugerido por archivo:** `5 MB` (suficiente para miles de filas de una microempresa).
- **Columnas mínimas requeridas en ambos archivos:**

| Campo lógico | Obligatorio | Ejemplo | Notas de normalización |
| :--- | :---: | :--- | :--- |
| **Fecha** | Sí | `2026-10-15` o `15/10/2026` | Convertir a formato estándar `YYYY-MM-DD`. |
| **Monto** | Sí | `150000.00` o `-45.50` | Limpiar símbolos de moneda (`$`), espacios y separadores de miles. |
| **Descripción / Concepto** | Sí | `Pago factura 1042` | Convertir a minúsculas, quitar tildes y espacios dobles para comparar. |
| **Referencia** | Opcional | `REF-98231` | Limpiar espacios y ceros a la izquierda si aplica. |

> **[Pendiente]:** Definir si el usuario mapeará manualmente las columnas en pantalla al subir el archivo o si se entregará una plantilla descargable estándar para el MVP.

---

## 2. Niveles del Motor de Conciliación

### Nivel 1 — Coincidencia Exacta (Incluido en MVP)
Un movimiento del banco y uno contable se emparejan automáticamente (`100 %` confianza) cuando cumplen:
1. **Monto idéntico** (diferencia = `0.00`).
2. **Fecha exacta** (mismo día) **Y** (referencia idéntica **O** descripción exactamente igual).

### Nivel 2 — Coincidencia Heurística / Sugerida (Incluido en MVP)
Para movimientos no emparejados en el Nivel 1, el sistema busca candidatos (`80 % - 95 %` confianza) cuando cumplen:
1. **Monto idéntico** (diferencia = `0.00`).
2. **Ventana de fechas:** Diferencia de hasta **`± 3 días`** calendario *(parámetro ajustable)*.
3. **Similitud de texto:** Coincidencia parcial en la descripción o referencia (ej. similitud mayor al `70 %`).

*Nota: Las coincidencias de Nivel 2 quedan marcadas como sugeridas para que el usuario las confirme con un clic.*

### Nivel 3 — Asistencia con IA (Post-MVP — Fuera de alcance inicial)
Reservado para futuras versiones: agrupación de múltiples pagos (`1:N` / `N:1`), detección automática de comisiones bancarias e impuestos financieros.

### Nivel 4 — Revisión Manual (Incluido en MVP)
Todos los movimientos sin pareja pasan a la bandeja de **Discrepancias** en la vista *Bank Reconciliation*, donde el usuario puede:
- Emparejar manualmente un movimiento del banco con uno contable.
- Marcar un movimiento como *Ajuste / Comisión bancaria* o *Pendiente para próximo periodo*.
- Exportar el resumen final de conciliación.