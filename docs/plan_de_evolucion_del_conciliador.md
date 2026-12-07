# Plan de evolución del conciliador bancario

Este documento separa las capacidades actuales de las que quedan pendientes. Es una guía para futuras implementaciones; no significa que los formatos o flujos descritos ya estén disponibles.

Ampliar a XLSX, XML o PDF **no es requisito para realizar una conciliación**. Con un extracto bancario y un libro contable en CSV que incluyan fecha y monto ya se puede ejecutar el flujo actual. Los formatos adicionales son mejoras opcionales de importación y solo se deberían implementar si los usuarios realmente los necesitan.

## Estado actual

- La conciliación funciona en el frontend y procesa los archivos localmente en memoria.
- Se admiten extractos bancarios y registros contables en CSV de hasta 5 MB por archivo.
- Cada archivo requiere encabezados y al menos una fila con fecha y monto válidos. Concepto y referencia ayudan a encontrar coincidencias.
- El emparejamiento es 1:1 y heurístico. Los casos sin pareja o con diferencias necesitan revisión humana.
- No hay API de conciliación, autenticación de producto, persistencia, aprobación, asociación manual ni exportación.
- XLSX, XML y PDF no están admitidos.

Para las reglas y columnas admitidas hoy, consulta [Reglas de lectura de archivos y conciliación](./reglas_de_conciliaci_n_bancaria.md).

## Trabajo pendiente

### 1. Definir los formatos y contratos de importación

- [ ] Recopilar archivos de ejemplo anonimizados por banco y por sistema contable, junto con una descripción de sus columnas y resultados esperados.
- [ ] Confirmar, con archivos de usuarios y sus necesidades, qué formatos adicionales valen la pena. No implementar un formato solo porque exista.
- [ ] Si se necesita Excel, definir primero si se admite `.xlsx`, `.xls` o ambos, y qué hacer con varias hojas, encabezados en distintas filas o columnas adicionales.
- [ ] Si se necesita XML, identificar los esquemas concretos de bancos o estándares a soportar. XML no es un formato bancario único; no aceptar cualquier estructura XML sin reconocer su esquema.
- [ ] Considerar PDF únicamente si los usuarios no pueden obtener un formato estructurado. Decidir si se admiten documentos con texto seleccionable o escaneados con OCR, qué diseños se soportan y cómo se confirmarán los datos extraídos antes de conciliarlos.
- [ ] Documentar límites por tipo de archivo: tamaño, hojas, páginas, filas y tiempo de procesamiento. Revisar también el contenido real del archivo; la extensión y el MIME declarados no bastan para identificarlo.
- [ ] Establecer qué pasa con fórmulas, celdas combinadas, archivos cifrados, contenido corrupto, macros y estructuras comprimidas anómalas. No ejecutar macros ni cargar recursos externos durante la importación.

### 2. Normalizar y validar los movimientos

- [ ] Convertir cada formato admitido a un modelo común sin perder la referencia al origen: nombre del archivo, fila, hoja o página.
- [ ] Estandarizar fechas, zonas horarias, separadores decimales, signos débito/crédito y monedas. Mantener el valor y formato originales para que el usuario pueda auditar la conversión.
- [ ] Definir soporte para más de una cuenta, moneda y periodo en un mismo archivo, además de saldos iniciales y finales cuando existan.
- [ ] Detectar posibles filas duplicadas y reportarlas para revisión; no eliminarlas silenciosamente.
- [ ] Presentar errores por fila y permitir corregir la fuente o descartar explícitamente filas inválidas, sin aplicar importaciones parciales inadvertidas.
- [ ] Revalidar los límites actuales de 5 MB al agregar nuevos formatos y aumentar un límite solo con pruebas de memoria y tiempo de procesamiento.

### 3. Mejorar la conciliación y la revisión de excepciones

- [ ] Medir el motor con un conjunto de resultados esperados, revisado manualmente, que incluya referencias duplicadas, pagos parciales, devoluciones, comisiones, fechas cercanas y movimientos ambiguos.
- [ ] Reportar precisión y errores por tipo de archivo y regla antes de ajustar puntuaciones o automatizar decisiones. Una puntuación heurística no debe presentarse como probabilidad.
- [ ] Evaluar si el emparejamiento requiere asignación global, relaciones de uno a varios o manejo de montos parciales; conservar 1:1 solo si los casos reales lo justifican.
- [ ] Permitir asociar y desasociar movimientos manualmente, registrar notas y motivos, y marcar decisiones como revisadas o aprobadas según permisos.
- [ ] Mostrar claramente los movimientos originales y su evidencia. Registrar ajustes como propuestas separadas; no modificar los archivos fuente ni contabilizar automáticamente.
- [ ] Añadir exportación de resultados y excepciones con filtros, periodo, cuenta y explicación del emparejamiento.

### 4. Completar backend, privacidad y operación

- [ ] Diseñar la API y los modelos de negocio para empresas, usuarios, cuentas, periodos, archivos, movimientos y decisiones de revisión.
- [ ] Implementar autenticación y autorización por empresa/rol; probar que un usuario no pueda consultar ni modificar información de otra empresa.
- [ ] Decidir explícitamente si los archivos se quedan en el navegador o se procesan en el backend. Si se suben, aplicar límites, validación de contenido, almacenamiento temporal seguro y eliminación definida.
- [ ] Definir cifrado en tránsito y en reposo, retención y borrado, copias de seguridad y auditoría de acciones. Evitar guardar importes, referencias o credenciales en logs innecesarios.
- [ ] Antes de un despliegue público, reemplazar el servidor Django de desarrollo por uno de producción y configurar TLS, secretos, hosts permitidos, controles de acceso, monitoreo y restauración de respaldos.
- [ ] Aprobar los avisos legales y la política de privacidad antes de recibir información financiera real.

### 5. Validar experiencia y preparar una publicación

- [ ] Probar con archivos anonimizados de cada formato acordado, incluyendo archivos grandes, malformados, vacíos, cifrados y con datos ambiguos.
- [ ] Añadir pruebas unitarias, de integración y de navegador para importación, sincronización de cuenta/periodo, conciliación, filtros, limpieza y exportación.
- [ ] Revisar accesibilidad con teclado y lector de pantalla, mensajes de error, diseño adaptable y compatibilidad en navegadores objetivo.
- [ ] Ejecutar una revisión de seguridad sobre la arquitectura y el flujo real de datos antes de habilitar persistencia o acceso remoto.
- [ ] Definir criterios de aceptación y responsables para aprobar cambios de matching; no declarar una precisión universal sin resultados medidos.

## Orden sugerido

1. Reunir muestras anonimizadas y acordar columnas y resultados esperados para CSV.
2. Fortalecer la validación del modelo común y crear pruebas de regresión para CSV.
3. Medir si los usuarios necesitan otros formatos; si es así, implementar primero el formato estructurado más usado y solo los esquemas acordados.
4. Evaluar PDF como último recurso, con revisión humana; añadir OCR solo si casos reales lo justifican.
5. Completar la revisión manual, notas y exportación de excepciones.
6. Diseñar e implementar backend, permisos, almacenamiento y operación de producción antes de trabajar con datos reales.

