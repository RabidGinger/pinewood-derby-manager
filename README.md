# 🏎️ Pinewood Derby Manager

A full-stack web application for managing Pinewood Derby races with real-time updates, multiple brackets, and configurable heat generation.

## Features

### Race Director (Authenticated)
- **Multi-Event Support** — Create and manage multiple derby events with historical results
- **Custom Brackets** — Define brackets with custom names, rules, and descriptions; cars can participate in multiple brackets
- **Car Management** — Register cars with name, owner, number, den, pack, weight, and photo URL
- **Optional Check-In** — Configurable car check-in requirement per event
- **Auto Heat Generation** — Round-robin lane rotation algorithm ensures every car races in every lane
- **Configurable Lanes** — 2-10 lanes per event (default: 4)
- **Race Control** — Start/stop heats, manually enter times and placements
- **Standings** — Auto-calculated points, averages, and rankings
- **Elimination Control** — Eliminate or reinstate any car (Race Director override)
- **Points & Elimination Formats** — Choose per event
- **Export** — Results export (planned)

### Spectator (Anonymous via Share Code)
- **Live Race View** — See current heat, next heat, and all car statuses in real-time
- **Real-Time Updates** — SignalR WebSocket push notifications
- **Standings** — Live rankings per bracket
- **No Login Required** — Access via shared URL or QR code

### Projector/Display View
- **Large-Format Display** — Dark theme optimized for projection
- **Auto-Updating** — Real-time heat and standings updates
- **Standings Rotation** — Automatically cycles through bracket standings between heats

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 19 (TypeScript) + Vite |
| **Backend** | ASP.NET Core 6 Web API (C#) |
| **Real-Time** | SignalR (WebSockets) |
| **Database** | SQL Server (LocalDB for dev, Azure SQL for prod) |
| **Auth** | ASP.NET Core Identity + JWT |
| **Hosting** | Azure App Service (planned) |

## Project Structure

```
pinewood-derby-manager/
├── src/
│   ├── PinewoodDerby.Api/          # ASP.NET Core Web API
│   │   ├── Controllers/             # API endpoints
│   │   ├── Models/                  # Domain entities & DTOs
│   │   ├── Services/                # Business logic (heat gen, standings)
│   │   ├── Hubs/                    # SignalR real-time hub
│   │   └── Data/                    # EF Core DbContext
│   └── pinewood-derby-web/          # React TypeScript SPA
│       └── src/
│           ├── pages/               # Page components
│           ├── services/            # API client (Axios)
│           └── contexts/            # Auth context
├── tests/
│   └── PinewoodDerby.Api.Tests/     # xUnit tests
├── .gitignore
├── PinewoodDerbyManager.sln
└── README.md
```

## Getting Started

### Prerequisites
- .NET 6 SDK
- Node.js 18+
- SQL Server LocalDB (included with Visual Studio)

### Backend (API)

```bash
cd src/PinewoodDerby.Api
dotnet restore
dotnet ef database update    # Apply migrations (requires dotnet-ef tool)
dotnet run                   # Starts on http://localhost:5062
```

### Frontend (React SPA)

```bash
cd src/pinewood-derby-web
npm install
npm run dev                  # Starts on http://localhost:5173
```

### First-Time Setup
1. Start the API server
2. Start the frontend dev server
3. Navigate to `http://localhost:5173`
4. Register a Race Director account
5. Create an event, add cars, create brackets, assign cars, generate heats
6. Share the spectator URL: `http://localhost:5173/live/{shareCode}`
7. Open projector view: `http://localhost:5173/display/{shareCode}`

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register Race Director |
| POST | `/api/auth/login` | Login |

### Events (Auth Required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/events` | List all events |
| GET | `/api/events/{id}` | Event details |
| POST | `/api/events` | Create event |
| PUT | `/api/events/{id}` | Update event |
| DELETE | `/api/events/{id}` | Delete event |

### Cars (Auth Required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/events/{eventId}/cars` | List cars |
| POST | `/api/events/{eventId}/cars` | Register car |
| POST | `/api/events/{eventId}/cars/{id}/check-in` | Check in car |

### Brackets (Auth Required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/events/{eventId}/brackets` | Create bracket |
| POST | `/api/events/{eventId}/brackets/{id}/cars` | Assign cars |
| POST | `/api/events/{eventId}/brackets/{id}/generate-heats` | Generate heats |
| GET | `/api/events/{eventId}/brackets/{id}/standings` | Get standings |

### Race Control (Auth Required)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/events/{eventId}/race/heats/{heatId}/start` | Start heat |
| POST | `/api/events/{eventId}/race/heats/{heatId}/results` | Record results |
| POST | `/api/events/{eventId}/race/heats/{heatId}/complete` | Complete heat |

### Live/Spectator (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/live/{shareCode}` | Live race status |
| GET | `/api/live/{shareCode}/standings/{bracketId}` | Bracket standings |
| GET | `/api/live/{shareCode}/brackets` | List brackets |

## Heat Generation Algorithm

Uses **Perfect N-Scheduling (Round-Robin Lane Rotation)**:

- **With lane rotation ON**: Each car races exactly once in every lane. Cars are cycled using a rotation matrix for balanced pairings.
- **With lane rotation OFF**: Simple sequential assignment where each car races at least once.
- **Bye handling**: Empty lanes when car count isn't evenly divisible by lane count.

## Azure Deployment (Planned)

- **Azure App Service** — Host API + SPA
- **Azure SQL Database** — Relational data
- **Azure Blob Storage** — Car photo uploads
- **GitHub Actions** — CI/CD pipeline

## License

MIT