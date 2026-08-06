# WageHub local PostgreSQL

Local development only. No cloud deployment. No production credentials.

## Prerequisites

- Docker Desktop installed and **running** on Windows
- This repository as the current directory

## Start database

```powershell
docker compose up -d
```

Or from the repo root scripts (after dependencies exist later):

```powershell
npm run db:up
```

## Check status

```powershell
docker compose ps
docker compose logs postgres
```

## Stop database

Keeps the local data volume:

```powershell
docker compose down
```

## Reset database (destructive)

Removes the container **and** local volume (`wagehub_pg_data`):

```powershell
docker compose down -v
```

## Connection (local defaults)

| Setting | Value |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Database | `wagehub` |
| User | `wagehub` |
| Password | `wagehub_local_dev_only` |
| URL | `postgresql://wagehub:wagehub_local_dev_only@localhost:5432/wagehub` |

Copy `.env.example` to `.env.local` when apps need these values.
