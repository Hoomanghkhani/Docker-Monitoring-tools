# Docker Monitor

A premium web application for real‑time Docker container monitoring, log viewing, and authentication.

## Features
- **User authentication** with JWT (default admin / `admin123`).
- **Real‑time container list & stats** via Socket.io.
- **Live container logs** (last 100 lines) on demand.
- **Glassmorphism UI** with dark theme and smooth animations.
- Dockerized with a **Dockerfile** and **docker‑compose.yml** for easy deployment.

## Prerequisites
- Docker Engine (with access to `/var/run/docker.sock`).
- Node.js (>=18) if you want to run locally without Docker.

## Quick Start (Docker)
```bash
# Build and run the app
docker compose up --build
```
The app will be available at `http://localhost:3000`.

## Quick Start (Local Development)
```bash
# Install dependencies
npm install
# Start the server
npm start
```
Open `http://localhost:3000` in your browser.

## Default Credentials
- **Username:** `admin`
- **Password:** `admin123`

You can change the secret and port by editing the `.env` file.

## Project Structure
```
├─ public/                # Front‑end assets (HTML, CSS, JS)
│   ├─ index.html
│   ├─ styles.css
│   └─ app.js
├─ server.js              # Express + Socket.io backend
├─ Dockerfile             # Container image definition
├─ docker-compose.yml    # Docker compose configuration
├─ .env                  # Environment variables (JWT secret, port)
└─ package.json          # Node dependencies
```

## License
MIT
