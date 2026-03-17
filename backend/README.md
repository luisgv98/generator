# Backend generator

## Arranque

```bash
npm install
npm run dev
```

Servidor por defecto: `http://localhost:3001`

## Endpoints

### GET /api/health
Devuelve estado del servicio.

### POST /api/generator/crud
Recibe una spec JSON y devuelve un zip.

## Ejemplo rápido

```bash
curl -X POST http://localhost:3001/api/generator/crud \
  -H 'Content-Type: application/json' \
  --data @sample-specs/usuarios.table-modal-form.json \
  --output gestor-usuarios.zip
```

## Alcance de esta v1
- usa strings/plantillas simples
- genera código base consistente con tu patrón
- no resuelve todavía rutas padre, traducciones, API real ni catálogos remotos
