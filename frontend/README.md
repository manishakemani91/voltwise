# Voltwise — Frontend

React + TypeScript frontend for the Voltwise grid connection request platform.

## Tech Stack

- **React 18** with TypeScript
- **Vite** — build tool and dev server
- **Tailwind CSS** — utility-first styling
- **Leaflet** — interactive map for visualising connection requests
- **Vitest** — unit tests

## Prerequisites

- [Node.js 18+](https://nodejs.org/)

## Setup

```bash
cd frontend
npm install
```

Create a `.env` file:

```bash
cp .env.example .env
```

```env
VITE_API_URL=http://localhost:8000
```

## Development

```bash
npm run dev
```

App available at `http://localhost:8080`.

## Other Commands

| Command           | Description                          |
| ----------------- | ------------------------------------ |
| `npm run build`   | Production build (output in `dist/`) |
| `npm run preview` | Preview the production build locally |
| `npm run lint`    | Run ESLint                           |
| `npm run test`    | Run Vitest unit tests                |

## Project Structure

```
frontend/src/
├── api/           # API client functions (auth, requests, grid areas)
├── assets/        # Global CSS
├── components/    # Reusable UI components
│   ├── Layout/
│   ├── Map/
│   ├── RequestDrawer/
│   ├── RequestTable/
│   └── Toast/
├── contexts/      # AuthContext, ToastContext
├── hooks/         # Custom React hooks
├── types/         # Shared TypeScript types
├── views/         # Page components (Dashboard, AdminDashboard, LoginPage)
├── App.tsx
└── main.tsx
```
