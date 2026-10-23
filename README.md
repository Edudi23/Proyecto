# Conciliador Bancario Inteligente para Microempresas

Aplicación web diseñada para automatizar y optimizar la conciliación bancaria en micro y pequeñas empresas mediante el emparejamiento inteligente de extractos bancarios con registros contables o de ventas.

---

## 📁 Estructura del Proyecto

```
proyecto-conciliador-web/
├── .clinerules                 # Directrices y reglas de arquitectura
├── .gitignore                  # Exclusiones de control de versiones
├── README.md                   # Documentación general del proyecto
│
├── backend/                    # API y lógica de negocio (Clean Architecture)
│   ├── src/
│   │   ├── domain/             # Entidades, Value Objects, puertos/interfaces
│   │   │   ├── entities/
│   │   │   ├── value-objects/
│   │   │   ├── repositories/
│   │   │   └── services/
│   │   ├── application/        # Casos de uso y DTOs
│   │   │   ├── use-cases/
│   │   │   ├── dtos/
│   │   │   └── services/
│   │   ├── infrastructure/     # Adaptadores externos (BD, parsers, IA, storage)
│   │   │   ├── database/
│   │   │   ├── parsers/
│   │   │   ├── ai/
│   │   │   └── storage/
│   │   └── api/                # Controladores, rutas, middlewares y schemas
│   │       ├── controllers/
│   │       ├── routes/
│   │       ├── middlewares/
│   │       └── schemas/
│   └── tests/                  # Pruebas unitarias, de integración y fixtures
│       ├── unit/
│       ├── integration/
│       └── fixtures/
│
├── frontend/                   # Interfaz de usuario (Web App)
│   ├── src/
│   │   ├── components/         # Componentes visuales modulares
│   │   │   ├── ui/             # Componentes base (botones, modales, etc.)
│   │   │   ├── layout/         # Barra de navegación, sidebar, footer
│   │   │   ├── reconciliation/ # Tablas y tarjetas de conciliación
│   │   │   ├── dashboard/      # Métricas y resumen financiero
│   │   │   └── upload/         # Carga y previsualización de extractos
│   │   ├── pages/              # Páginas/vistas de la aplicación
│   │   ├── hooks/              # Custom hooks de React
│   │   ├── services/           # Clientes HTTP y conexión con API
│   │   ├── types/              # Definiciones de tipos TypeScript
│   │   └── utils/              # Funciones auxiliares y formateadores
│   └── public/                 # Archivos estáticos y recursos
│
└── docs/                       # Documentación técnica y funcional
    ├── architecture/           # Diagramas y decisiones de diseño
    └── api/                    # Especificaciones OpenAPI/Swagger
```

---

## 🚀 Motor de Conciliación (4 Niveles)

1. **Nivel 1 - Coincidencia Exacta:** Monto exacto + Fecha con tolerancia mínima + Referencia idéntica (100% confianza).
2. **Nivel 2 - Coincidencia Heurística:** Monto idéntico + Ventana de días + Similitud difusa en descripción (80-95% confianza).
3. **Nivel 3 - Asistencia con IA:** Agrupaciones 1:N y N:1, detección de patrones de comisiones y sugerencias con explicación semántica.
4. **Nivel 4 - Revisión Manual:** Interfaz interactiva para aprobación/rechazo humano y ajuste de discrepancias.

Para más detalles, consulta [.clinerules](./.clinerules).
