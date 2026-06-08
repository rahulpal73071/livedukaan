# 🌿 Live Dukaan
## Farm Inventory, Sales & Delivery Management System
### Tiera & Cielo Agro Private Limited

---

## Quick Start (Local)

### Terminal 1 — Backend
```bash
bash start_local_backend.sh
```

### Terminal 2 — Frontend
```bash
bash start_local_frontend.sh
```

Open http://localhost:3000 and login with **admin / TCAgro@12345**

---

## Production Deployment → See deployment/README.md

---

## Tech Stack
| Layer    | Technology                                    |
|----------|-----------------------------------------------|
| Frontend | Next.js 15, TypeScript, Tailwind, Shadcn/UI   |
| State    | Zustand + TanStack Query                      |
| Backend  | Django 5, Django REST Framework               |
| Auth     | JWT (SimpleJWT)                               |
| DB Local | SQLite                                        |
| DB Prod  | PostgreSQL                                    |
| Server   | Gunicorn + Nginx + PM2                        |
| SSL      | Let's Encrypt (Certbot)                       |

---

## Roles
- **Admin** — Full access
- **Manager** — Farm-scoped access
- **Team Member** — View products, create orders, update delivery status
