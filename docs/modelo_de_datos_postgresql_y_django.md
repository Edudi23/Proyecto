# Modelo de Datos (PostgreSQL / Django)

Este documento define la arquitectura relacional definitiva para el **Conciliador Bancario Web para Microempresas**, priorizando la exactitud financiera, el aislamiento estricto por usuario y la trazabilidad ante auditorías externas.

> **Estado:** 🟢 Aprobado para implementación en Django (`backend/apps/reconciliation/models.py`).

---

## 1. Diagrama de Clases (UML 2.5)

```mermaid
classDiagram
    direction TB

    class User {
        -BigInt id PK
        -String username
        -String email
        -String password
        -DateTime date_joined
        +get_full_name() String
    }

    class ReconciliationSession {
        -BigInt id PK
        -BigInt user_id FK
        -String name
        -String account_alias
        -SessionStatus status
        -Int date_tolerance_days
        -Int similarity_threshold
        -Decimal total_bank_amount
        -Decimal total_book_amount
        -Decimal discrepancy_amount
        -Int matched_count
        -Int unmatched_count
        -DateTime created_at
        -DateTime completed_at
        +recalculate_totals() void
        +complete_session() void
    }

    class UploadedFile {
        -BigInt id PK
        -BigInt session_id FK
        -SourceType source_type
        -String original_filename
        -String file_hash
        -Int row_count
        -DateTime uploaded_at
        +verify_integrity() Boolean
    }

    class Transaction {
        -BigInt id PK
        -BigInt session_id FK
        -BigInt uploaded_file_id FK
        -BigInt matched_with_id FK
        -Int row_number
        -SourceType source_type
        -Date transaction_date
        -String reference
        -Text raw_description
        -Text normalized_description
        -Decimal amount
        -MatchStatus match_status
        -Int confidence_score
        -Text audit_note
        -DateTime updated_at
        +link_with(target: Transaction, status: MatchStatus, score: Int) void
        +unlink() void
    }

    class AuditLog {
        -BigInt id PK
        -BigInt session_id FK
        -BigInt user_id FK
        -BigInt transaction_id FK
        -AuditAction action
        -Text details
        -DateTime created_at
    }

    class SessionStatus {
        <<enumeration>>
        DRAFT
        COMPLETED
    }

    class SourceType {
        <<enumeration>>
        BANK
        ACCOUNTING
    }

    class MatchStatus {
        <<enumeration>>
        EXACT
        HEURISTIC_SUGGESTED
        MANUAL_MATCHED
        DISCREPANCY
        BANK_FEE_ADJUSTMENT
        PENDING_NEXT_PERIOD
    }

    class AuditAction {
        <<enumeration>>
        FILE_UPLOADED
        AUTO_RECONCILED
        HEURISTIC_CONFIRMED
        MANUAL_MATCHED
        UNMATCHED
        STATUS_ADJUSTED
        SESSION_COMPLETED
    }

    User "1" -- "0..*" ReconciliationSession : posee
    User "1" -- "0..*" AuditLog : ejecuta
    ReconciliationSession "1" *-- "0..*" UploadedFile : contiene
    ReconciliationSession "1" *-- "0..*" Transaction : agrupa
    ReconciliationSession "1" *-- "0..*" AuditLog : registra
    UploadedFile "1" -- "0..*" Transaction : origina
    Transaction "0..1" -- "0..1" Transaction : matched_with
    Transaction "0..1" -- "0..*" AuditLog : referenciada en
```

---

## 2. Enumeraciones del Dominio (`TextChoices`)

Para evitar cadenas de texto inconsistentes en la base de datos, los estados y orígenes se restringen mediante enumeraciones controladas en Django:

| Enumeración | Valores permitidos | Uso en el sistema |
| :--- | :--- | :--- |
| **`SessionStatus`** | `DRAFT`, `COMPLETED` | Indica si la conciliación sigue abierta en revisión o ya fue cerrada definitivamente. |
| **`SourceType`** | `BANK`, `ACCOUNTING` | Identifica si el archivo o movimiento proviene del extracto bancario o del registro contable/ventas. |
| **`MatchStatus`** | `EXACT` | Emparejado automáticamente en **Nivel 1** ($100\%$ de certeza). |
| | `HEURISTIC_SUGGESTED` | Sugerido automáticamente en **Nivel 2** ($80\% - 95\%$ de certeza), pendiente de confirmación del usuario. |
| | `MANUAL_MATCHED` | Emparejado manualmente por el usuario en **Nivel 4**. |
| | `DISCREPANCY` | Movimiento sin pareja encontrada ni resolución asignada. |
| | `BANK_FEE_ADJUSTMENT` | Discrepancia resuelta como comisión bancaria, impuesto (ej. GMF $4\times 1000$) o ajuste contable. |
| | `PENDING_NEXT_PERIOD` | Movimiento válido que se reflejará en el extracto o contabilidad del siguiente mes. |
| **`AuditAction`** | `FILE_UPLOADED`, `AUTO_RECONCILED`, `HEURISTIC_CONFIRMED`, `MANUAL_MATCHED`, `UNMATCHED`, `STATUS_ADJUSTED`, `SESSION_COMPLETED` | Clasifica cada evento registrado en la bitácora de auditoría. |

---

## 3. Diccionario de Entidades y Tablas

### 3.1. `User` (Tabla nativa `auth_user` de Django)
Gestiona la autenticación y el aislamiento de propiedad de los datos.

| Campo | Tipo PostgreSQL / Django | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BigAutoField` | `PK` | Identificador único del usuario. |
| `username` | `CharField(150)` | `UNIQUE, NOT NULL` | Nombre de usuario único. |
| `email` | `EmailField` | `UNIQUE, NOT NULL` | Correo electrónico de acceso y contacto. |
| `password` | `CharField(128)` | `NOT NULL` | Contraseña almacenada mediante hash seguro (PBKDF2/Argon2). |
| `date_joined` | `DateTimeField` | `NOT NULL` | Fecha y hora de creación de la cuenta. |

---

### 3.2. `ReconciliationSession` (Tabla `reconciliation_reconciliationsession`)
Agrupa cada ejercicio de conciliación bancaria, sus parámetros de tolerancia y los totales consolidados para el dashboard y reportes.

| Campo | Tipo PostgreSQL / Django | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BigAutoField` | `PK` | Identificador único de la sesión. |
| `user` | `ForeignKey(User)` | `FK, NOT NULL, CASCADE` | Dueño exclusivo de la conciliación. |
| `name` | `CharField(150)` | `NOT NULL` | Nombre descriptivo (ej. *"Conciliación Octubre 2026"*). |
| `account_alias` | `CharField(100)` | `BLANK` | Alias opcional (ej. *"Cuenta Corriente Bancolombia"*) sin exponer números de cuenta reales. |
| `status` | `CharField(20)` | `DEFAULT 'DRAFT'` | Estado actual (`SessionStatus`). |
| `date_tolerance_days` | `PositiveSmallIntegerField` | `DEFAULT 3` | Ventana de días ($\pm N$) aplicada en el motor heurístico (Nivel 2). |
| `similarity_threshold` | `PositiveSmallIntegerField` | `DEFAULT 70` | Porcentaje mínimo de similitud de texto ($0 - 100$) aplicado en Nivel 2. |
| `total_bank_amount` | `DecimalField(16, 2)` | `DEFAULT 0.00` | Suma algebraica de todos los movimientos bancarios cargados. |
| `total_book_amount` | `DecimalField(16, 2)` | `DEFAULT 0.00` | Suma algebraica de todos los movimientos contables cargados. |
| `discrepancy_amount` | `DecimalField(16, 2)` | `DEFAULT 0.00` | Diferencia neta entre el total bancario y el total contable. |
| `matched_count` | `PositiveIntegerField` | `DEFAULT 0` | Cantidad de movimientos conciliados/resueltos. |
| `unmatched_count` | `PositiveIntegerField` | `DEFAULT 0` | Cantidad de movimientos pendientes en discrepancia. |
| `created_at` | `DateTimeField` | `AUTO_NOW_ADD` | Fecha y hora de creación de la sesión. |
| `completed_at` | `DateTimeField` | `NULL, BLANK` | Fecha y hora exacta en que el usuario cerró la conciliación. |

---

### 3.3. `UploadedFile` (Tabla `reconciliation_uploadedfile`)
Registra la evidencia criptográfica y estructural de cada archivo subido, permitiendo auditar el origen sin necesidad de conservar archivos sensibles en el servidor.

| Campo | Tipo PostgreSQL / Django | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BigAutoField` | `PK` | Identificador único del archivo procesado. |
| `session` | `ForeignKey(ReconciliationSession)` | `FK, NOT NULL, CASCADE` | Sesión a la que pertenece el archivo. |
| `source_type` | `CharField(20)` | `NOT NULL` | Origen de los datos: `BANK` o `ACCOUNTING`. |
| `original_filename` | `CharField(255)` | `NOT NULL` | Nombre original del archivo `.xlsx` o `.csv`. |
| `file_hash` | `CharField(64)` | `NOT NULL` | Huella digital `SHA-256` del archivo original para verificación de integridad. |
| `row_count` | `PositiveIntegerField` | `NOT NULL` | Cantidad total de filas válidas extraídas e insertadas. |
| `uploaded_at` | `DateTimeField` | `AUTO_NOW_ADD` | Marca de tiempo de la carga. |

---

### 3.4. `Transaction` (Tabla `reconciliation_transaction`)
Almacena cada movimiento individual extraído de los archivos, conservando el dato original intacto junto con su versión normalizada y el estado del emparejamiento.

| Campo | Tipo PostgreSQL / Django | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BigAutoField` | `PK` | Identificador único del movimiento. |
| `session` | `ForeignKey(ReconciliationSession)` | `FK, NOT NULL, CASCADE` | Sesión de conciliación a la que pertenece. |
| `uploaded_file` | `ForeignKey(UploadedFile)` | `FK, NOT NULL, CASCADE` | Archivo exacto de donde se extrajo la fila. |
| `matched_with` | `OneToOneField('self')` | `FK, NULL, BLANK, SET_NULL` | Enlace exclusivo $1:1$ con el movimiento pareja del otro origen. |
| `row_number` | `PositiveIntegerField` | `NOT NULL` | Número de fila exacta dentro del Excel/CSV original (trazabilidad). |
| `source_type` | `CharField(20)` | `NOT NULL` | Origen del movimiento (`BANK` o `ACCOUNTING`). |
| `transaction_date` | `DateField` | `NOT NULL, INDEX` | Fecha del movimiento estandarizada a `YYYY-MM-DD`. |
| `reference` | `CharField(100)` | `BLANK, INDEX` | Código o referencia bancaria limpia (si existe en el archivo). |
| `raw_description` | `TextField` | `NOT NULL` | Descripción exacta tal como venía en el archivo fuente (**inmutable**). |
| `normalized_description` | `TextField` | `NOT NULL` | Descripción en minúsculas, sin tildes ni espacios dobles para el algoritmo. |
| `amount` | `DecimalField(16, 2)` | `NOT NULL, INDEX` | Monto exacto con signo positivo (ingreso) o negativo (egreso). |
| `match_status` | `CharField(30)` | `DEFAULT 'DISCREPANCY', INDEX` | Estado actual del cruce (`MatchStatus`). |
| `confidence_score` | `PositiveSmallIntegerField` | `DEFAULT 0` | Nivel de certeza del cruce ($0$ a $100$). |
| `audit_note` | `TextField` | `BLANK` | Justificación ingresada por el usuario al resolver una discrepancia manualmente. |
| `updated_at` | `DateTimeField` | `AUTO_NOW` | Última modificación del estado del movimiento. |

---

### 3.5. `AuditLog` (Tabla `reconciliation_auditlog`)
Bitácora cronológica e inmutable que respalda cada acción humana o automática realizada sobre una conciliación.

| Campo | Tipo PostgreSQL / Django | Restricciones | Descripción |
| :--- | :--- | :--- | :--- |
| `id` | `BigAutoField` | `PK` | Identificador único del registro de auditoría. |
| `session` | `ForeignKey(ReconciliationSession)` | `FK, NOT NULL, CASCADE` | Sesión donde ocurrió el evento. |
| `user` | `ForeignKey(User)` | `FK, NOT NULL, PROTECT` | Usuario que ejecutó la acción (`PROTECT` impide borrar usuarios con historial auditado). |
| `transaction` | `ForeignKey(Transaction)` | `FK, NULL, BLANK, SET_NULL` | Movimiento afectado (si aplica a una fila específica). |
| `action` | `CharField(50)` | `NOT NULL` | Tipo de evento (`AuditAction`). |
| `details` | `TextField` | `NOT NULL` | Descripción legible de la acción (ej. *"Emparejó fila #12 Banco con fila #45 Contabilidad"*). |
| `created_at` | `DateTimeField` | `AUTO_NOW_ADD` | Fecha y hora exacta del evento. |

---

## 4. Reglas de Integridad, Índices y Seguridad

1. **Aislamiento Multiusuario Estricto:** Toda consulta en las vistas y servicios de Django debe filtrarse explícitamente por `user=request.user` (o `session__user=request.user`). Nunca se accederá a un recurso únicamente por su `id`.
2. **Exactitud Monetaria:** Todos los montos utilizan `DecimalField(max_digits=16, decimal_places=2)` (equivalente a `NUMERIC(16,2)` en PostgreSQL), soportando cifras de hasta $99.999.999.999.999,99$ sin errores de redondeo de punto flotante.
3. **Inmutabilidad del Dato Fuente:** Los campos `raw_description`, `amount`, `transaction_date`, `row_number` y `file_hash` nunca se sobrescriben tras la carga inicial. Si se requiere justificar un cambio, se registra en `audit_note` y `AuditLog`.
4. **Garantía de Emparejamiento $1:1$:** El uso de `OneToOneField('self')` en `Transaction.matched_with` garantiza a nivel de motor de base de datos que un movimiento no pueda vincularse simultáneamente con dos registros distintos.
5. **Índices de Rendimiento:** Se crean índices compuestos en PostgreSQL sobre `(session_id, source_type, match_status)` y `(session_id, amount, transaction_date)` para que el motor de conciliación cruce miles de filas en milisegundos.
6. **Sanitización de Archivos Temporales:** Una vez extraídas las filas a `Transaction` y calculado el `file_hash`, el archivo `.xlsx`/`.csv` temporal se elimina inmediatamente del sistema de archivos del contenedor.