# Reglas de lectura de archivos y conciliación

Este documento describe lo que implementa actualmente el frontend. La importación se procesa en el navegador; no se guarda en el backend ni en el almacenamiento local del navegador.

## Archivos admitidos

- Solo archivos `.csv`, de hasta **5 MB por archivo**, con delimitador coma o punto y coma.
- El nombre/extensión se valida en el selector y en *drag & drop*. El atributo `accept` del HTML es solo una ayuda del navegador.
- Se admiten campos entre comillas, comillas escapadas y saltos de línea dentro de un campo. Se rechazan comillas mal formadas, encabezados vacíos o duplicados y filas con más columnas que los encabezados.
- Se necesitan encabezados y al menos una fila de movimientos. Si una fila no es válida, se rechaza la importación completa y no se aplican cambios parciales.
- `.xlsx`, `.xml` y `.pdf` no son compatibles con esta pantalla.

## Columnas CSV

| Campo | Necesario | Encabezados admitidos |
|---|---:|---|
| Fecha | Sí | `fecha`, `date`, `fecha_movimiento`, `fecha_registro` |
| Monto | Sí | `monto`, `valor`, `amount`, `importe`, `total` |
| Concepto | Recomendado | `concepto`, `descripcion`, `description`, `detalle`, `memo` |
| Referencia | Recomendado | `referencia`, `reference`, `documento`, `id`, `numero_documento` |
| Tipo/dirección | Recomendado si el monto viene sin signo | `tipo_movimiento`, `tipo_de_movimiento`, `naturaleza`, `tipo`, `debe_haber`, `debit_credit` |

Las fechas aceptadas son `YYYY-MM-DD`, `YYYY/MM/DD`, `DD-MM-YYYY` y `DD/MM/YYYY`; las fechas imposibles se rechazan. Los montos se normalizan a centavos enteros y aceptan formatos como `18.000`, `18,000`, `$ -185.000,00`, `1.234,56` y `1,234.56`. Se rechazan valores vacíos, separadores ambiguos/mal formados y más de dos decimales.

Si hay un tipo de movimiento reconocible, este determina el signo: débito/retiro/egreso/cargo/salida se considera negativo; crédito/depósito/ingreso/abono/entrada, positivo. Sin un tipo reconocido se conserva el signo original. Los montos se muestran como COP; el archivo no identifica ni valida moneda, cuenta, saldo inicial/final ni consistencia del saldo.

La referencia y el concepto no son obligatorios, pero su ausencia reduce la evidencia disponible para emparejar. Para completar la cuenta, el CSV del extracto puede incluir `banco`, `entidad_bancaria`, `entidad`, `nombre_banco` o `banco_origen`, junto con `tipo_cuenta`, `tipo_de_cuenta`, `producto_bancario` o `producto`. Al importar un extracto sin esos metadatos se limpia el valor anterior para no mostrar una cuenta obsoleta. Importar solo el CSV contable no reemplaza los datos de cuenta del extracto; si no hay extracto, el control de periodo puede tomar la fecha más antigua del libro. En cualquier caso, el control muestra una fecha de referencia, no un rango validado. Los metadatos de XML no se leen.

## Reglas de conciliación actuales

El motor empareja movimientos uno a uno. La referencia se compara sin distinguir mayúsculas y minúsculas. Una referencia única en ambas fuentes es evidencia suficiente para proponer una pareja; si está repetida, se exige evidencia adicional. Sin una referencia coincidente, se crea candidato cuando el monto coincide y además la fecha está a no más de dos días o el concepto tiene una similitud mínima de `50 %`.

Los candidatos se ordenan de mayor a menor puntuación: monto (`50`), referencia (`35`), cercanía de fecha (hasta `15`) y similitud de concepto (`10`). La similitud compara palabras únicas de más de tres caracteres mediante solapamiento. En empates se conserva el orden de entrada. Es una heurística ordenada, no un algoritmo de asignación global óptima; duplicados, referencias reutilizadas y movimientos similares pueden requerir revisión humana.

- **Conciliado:** pareja con el mismo monto.
- **Diferencia:** pareja candidata con montos distintos.
- **Sin contable:** movimiento del extracto sin pareja.
- **Sin banco:** registro contable sin pareja.

Los dos últimos estados aparecen en el filtro **Pendientes**. El filtro y las métricas de discrepancia cuentan únicamente parejas con monto distinto. El porcentaje de conciliación se calcula respecto a los movimientos bancarios. La confianza es una puntuación heurística, no una probabilidad ni una aprobación contable.

El detalle explica la evidencia real del cruce (referencia, monto, fecha y/o concepto); no atribuye criterios que no coincidieron. La interfaz permite filtrar y consultar el detalle, pero no permite aún agregar notas, aprobar/rechazar, enlazar manualmente, exportar o registrar ajustes. No modifica los libros contables.

## Revisión recomendada de excepciones

1. Abrir **Discrepancias** y **Pendientes** por separado.
2. Verificar los dos valores originales, su signo, referencia y fecha frente a los documentos fuente.
3. Considerar diferencias de fecha, depósitos en tránsito, pagos pendientes, comisiones/intereses, duplicados, errores de carga o transacciones desconocidas.
4. No aceptar una pareja solo por su puntuación; revisar la evidencia y conservar la decisión/ajuste en el sistema contable correspondiente.
5. Si el CSV estaba mal formado, corregir el archivo fuente y volver a importarlo. Esta interfaz no guarda notas ni decisiones de revisión.

La suma de importes firmados puede servir como control agregado, pero no sustituye la cuadratura con saldos iniciales/finales ni una conciliación por moneda/cuenta. No existe una promesa de conciliación perfecta: la precisión depende de la calidad y unicidad de las columnas suministradas.

Como referencia sobre diferencias habituales en una conciliación bancaria (partidas en tránsito, tarifas/intereses, errores y transacciones no reconocidas), consulta [Sage: What is bank reconciliation?](https://www.sage.com/en-us/blog/what-is-bank-reconciliation/).

## Verificación y compilación

Desde `frontend/`:

- `npm test`: ejecuta pruebas unitarias del parser y del motor con el test runner nativo de Node.
- `npm run check`: comprueba sintaxis JavaScript.
- `npm run build`: compila únicamente las páginas HTML de registro, conciliación, términos y privacidad junto con sus recursos importados; genera `frontend/build/`.

### Prueba manual de carga y conciliación con CSV sintéticos

Los archivos de prueba se encuentran en `frontend/tests/fixtures/`:

- `extracto-prueba.csv`: tres movimientos bancarios con metadatos de Bancolombia y cuenta de ahorros.
- `libro-contable-prueba.csv`: dos registros que pueden asociarse a movimientos del extracto y un registro sin pareja.

Para probar la pantalla, abre **Conciliación bancaria**, selecciona **Importar movimientos**, arrastra cada archivo a su recuadro correspondiente y pulsa **Conciliar archivos**. El resultado esperado para estos datos es:

| Resultado | Cantidad | Caso |
|---|---:|---|
| Conciliado | 1 | `REF-001`: egreso de $150.000 en ambas fuentes. |
| Diferencia | 1 | `REF-002`: débito bancario de $25.000 y egreso contable de $20.000; diferencia de $5.000. |
| Sin contable | 1 | `REF-003`: abono bancario de $500.000 sin registro contable. |
| Sin banco | 1 | `REF-004`: egreso contable de $75.000 sin movimiento bancario. |

La pestaña **Pendientes** agrupa los dos últimos casos. Para este ejemplo, el resumen muestra tres movimientos por fuente, una coincidencia, una diferencia de $5.000 y 33 % conciliado (una coincidencia exacta de tres movimientos bancarios). Los totales netos son $325.000 para el extracto y -$245.000 para el libro; no representan saldos bancarios ni se espera que sean iguales en este conjunto sintético.

Al importar el extracto, la cuenta se completa con sus metadatos y el periodo toma como referencia su primera fecha (`2026-03-02`). Pulsa **Limpiar datos** al terminar para comprobar que se vacíen resultados, archivos, cuenta y periodo.

Estos archivos sirven para comprobar la ruta de carga y los estados básicos del motor; son datos inventados y no demuestran la precisión con extractos reales. Para medirla hacen falta muestras anonimizadas y resultados esperados revisados por una persona con conocimiento contable.

Para planificar los formatos y capacidades aún no implementados, consulta el [plan de evolución del conciliador](./plan_de_evolucion_del_conciliador.md).
