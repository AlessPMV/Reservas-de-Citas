# Sistema Web de Reservas de Citas (SaaS Multi-Tenant)

Sistema web SaaS multi-tenant para la gestión integral de citas, clientes, empleados y servicios. Diseñado para que múltiples organizaciones (clínicas, barberías, consultorios, etc.) operen en la misma plataforma con **aislamiento estricto por `tenantId`**.

## Integrantes:
- Marcelo Valer, Alessandro Percy
- Osorio Blancas, Jose Carlos

## Arquitectura

- **Frontend:** React + Vite, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, React Router, Axios, FullCalendar, Day.js, SweetAlert2, React Toastify, Validator.js.
- **Backend:** Node.js + Express, arquitectura en capas (routes/controllers/services/repositories/models), JWT, bcryptjs, Validator.js, Day.js.
- **Base de datos:** MongoDB Atlas (Mongoose).
- **Multi-tenancy:** cada documento operativo incluye `tenantId`; repositorios fail-closed; JWT con `sub`, `tenantId`, `role`, `tokenVersion`; middlewares de autenticación, tenant y autorización RBAC.
- **Identidad visual:** azul corporativo `#0066CC`, barra de navegación unificada y estilos propios para FullCalendar v7. `@import "tailwindcss";` se declara al inicio de `frontend/src/index.css`; el calendario registra `classicThemePlugin` y aplica clases personalizadas `fc-custom-*` definidas en `frontend/src/index.css`, junto con `.nav` / `.nav-inner` e `input:disabled`.
- **Identificadores públicos:** los modelos (`Tenant`, `User`, `Client`, `Employee`, `Service`, `WorkSchedule`, `Appointment`) incluyen `publicId` como UUID generado con `crypto.randomUUID()`, indexado y expuesto en respuestas seguras; `BaseRepository` impide su modificación y el seed realiza el backfill cuando hace falta.

## Estructura del repositorio

```text
backend/    # API REST /api/v1, modelos, repositorios, middlewares, políticas, seed
frontend/   # SPA React + Vite
SPEC_OPENCODE.md
```

## Requisitos previos

- Node.js 20.19+ o 22.12+ (requerido por Vite 8)
- npm 9+
- Cuenta/proyecto en MongoDB Atlas y cadena de conexión válida

## Configuración e instalación

### 1. Clonar e instalar dependencias

```bash
# Backend
cd backend
npm install

# Frontend
cd ../frontend
npm install
```

### 2. Configurar variables de entorno

Crear archivos `.env` a partir de los ejemplos:

```bash
# Backend
cp backend/.env.example backend/.env

# Frontend
cp frontend/.env.example frontend/.env
```

**`backend/.env`**

```env
PORT=5000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<db>?retryWrites=true&w=majority
JWT_SECRET=change_me
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
```

**`frontend/.env`**

```env
VITE_API_URL=http://localhost:5000/api/v1
```

### 3. Poblar datos de prueba (seed)

El seed crea dos organizaciones completas, usuarios por rol, servicios, empleados, horarios y citas en los 5 estados.

```bash
cd backend
npm run seed
```

### 4. Levantar el proyecto

En terminales separadas:

```bash
# Terminal 1 - Backend
cd backend
npm run dev
```

```bash
# Terminal 2 - Frontend
cd frontend
npm run dev
```

- API: `http://localhost:5000/api/v1`
- Frontend: `http://localhost:5173`

## Credenciales de prueba (seed)

Contraseña para todos los usuarios seed: **`Password123!`**

### Organización A: Clínica Dental Sonrisa (`clinica-dental-sonrisa`)

| Rol | Nombre | Correo |
|---|---|---|
| Administrador | Admin Sonrisa | `admin@sonrisa.test` |
| Recepcionista | Recepción Sonrisa | `recepcion@sonrisa.test` |
| Profesional | Dra. Ana Pérez | `ana.pro@sonrisa.test` |
| Cliente | Carlos Cliente | `carlos.cliente@sonrisa.test` |

### Organización B: Barbería Estilo Urbano (`barberia-estilo-urbano`)

| Rol | Nombre | Correo |
|---|---|---|
| Administrador | Admin Urbano | `admin@urbano.test` |
| Recepcionista | Recepción Urbano | `recepcion@urbano.test` |
| Profesional | Luis Barbero | `luis.pro@urbano.test` |
| Cliente | Mario Cliente | `mario.cliente@urbano.test` |

## Resumen de cumplimiento HU-01 a HU-18

| HU | Descripción | Estado |
|---|---|---|
| HU-01 | Inicio y cierre de sesión seguro | Cumplida. Login JWT, validación de credenciales, sesión cliente, bloqueo cuenta inactiva, logout. |
| HU-02 | Control de acceso basado en roles (RBAC) | Cumplida. Roles `admin/recepcionista/profesional/cliente`, `AuthorizationPolicy`, guards frontend/backend, validación de rol/estado/tokenVersion en sesión activa. |
| HU-03 | Gestión CRUD de clientes | Cumplida. CRUD con validaciones, unicidad por tenant y protección ante eliminación con historial. |
| HU-04 | Gestión CRUD de empleados | Cumplida. CRUD, asociación de servicios, horario inicial, protección ante eliminación con citas futuras. |
| HU-05 | Gestión CRUD de servicios | Cumplida. CRUD con validaciones y protección ante eliminación con citas programadas. |
| HU-06 | Consulta de disponibilidad y registro de cita | Cumplida. Disponibilidad por empleado/fecha/servicio, creación de cita, cliente rápido, prevención de solapamientos. |
| HU-07 | Reprogramación de citas | Cumplida. Reprogramación con validación de disponibilidad y reglas de estado. |
| HU-08 | Cancelación de citas | Cumplida. Cancelación con motivo, reglas de plazo/configuración y confirmación UI. |
| HU-09 | Confirmación/gestión operativa de citas | Cumplida. Cambios de estado operativos, acciones por rol, feedback visual. |
| HU-10 | Calendario interactivo | Cumplida. FullCalendar v7 con vistas día/semana/mes, colores por estado, detalle modal, now indicator, retry ante error. |
| HU-11 | Citas vencidas y seguimiento visual | Cumplida. Resaltado de citas vencidas sin actualizar y acciones rápidas según rol. |
| HU-12 | Búsqueda y filtrado de historial de citas | Cumplida. Filtros combinables por cliente, empleado, servicio, estado y rango de fechas; validación de rango; estado vacío claro. |
| HU-13 | Panel de control / Dashboard con indicadores | Cumplida. KPIs por estado, selector `week/month/all`, servicios más solicitados, clientes frecuentes y estado vacío orientativo. |
| HU-14 | Aislamiento estricto multi-tenant SaaS | Cumplida. `tenantId` en entidades operativas, repositorios fail-closed, tenant/auth middleware, JWT con tenant, consultas scoped por organización. |
| HU-15 | Validación de formularios y resiliencia ante errores | Cumplida. Validaciones en frontend/backend, mensajes claros, manejo de errores API/red y guards de UI. |
| HU-16 | Onboarding/registro de organización (tenant) | Cumplida. Registro de tenant con usuario administrador inicial. |
| HU-17 | Gestión de jornadas laborales | Cumplida en backend/modelo/reglas; soporte operativo para disponibilidad. La cobertura UI puede variar según la pantalla implementada. |
| HU-18 | Script seed multi-tenant para evaluación | Cumplida. `npm run seed` crea 2 organizaciones, 4 roles por organización, servicios, empleados, horarios y citas en 5 estados. |

## Interfaz y experiencia (bloque P2)

- **Tailwind CSS v4:** compilado mediante el plugin `@tailwindcss/vite` en `frontend/vite.config.js`. Las utilidades `grid grid-cols-1 md:grid-cols-2 gap-4` y `overflow-x-auto` colapsan formularios, KPIs y tablas a una sola columna en móvil (320–768 px) sin desbordes.
- **`lucide-react`:** iconos `LayoutDashboard`, `Calendar`, `Briefcase`, `Users`, `Scissors`, `LogOut` y `Search` integrados en la navegación, encabezados y botones principales, manteniendo el color corporativo `#0066CC`.
- **Confirmaciones:** `confirmDialog` (SweetAlert2) se ejecuta antes de cada cambio de estado en el historial de citas y en el modal del calendario; la cancelación conserva su campo de motivo.
- **Calendario:** locale español importado desde `@fullcalendar/core/locales/es` (resuelto al paquete de FullCalendar v7 en la configuración de Vite), con aviso discreto cuando el rango visible no tiene citas.
- **Acceso inicial:** los usuarios con rol `cliente` son redirigidos a `/calendar` tras iniciar sesión o registrar una organización.

## Notas de seguridad y multi-tenancy

- Todas las consultas operativas deben incluir `tenantId`.
- El backend aplica principio **fail-closed** ante falta de contexto tenant.
- No compartir datos entre organizaciones; la unicidad sensible se maneja por tenant cuando corresponde.
- No commitear archivos `.env`; usar `.env.example` como plantilla.
