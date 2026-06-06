# GymFlow Management

A deployment-ready, dependency-free full-stack gym management project with a browser dashboard, Node.js REST API, JSON persistence, tests, Docker support, and Render deployment configuration.

## Features

- Executive dashboard for active members, revenue, due payments, and class fill rate.
- Member CRM with membership creation and one-click check-in actions.
- Membership plan catalogue.
- Upcoming classes with coach, capacity, and enrollment details.
- Payments data model for paid and due invoices.
- REST API with validation and automated tests.
- Production build step that copies static assets into `dist` for the Node server.
- Dockerfile and `render.yaml` for straightforward cloud deployment.
- No third-party runtime packages, so it runs even in locked-down environments where package installation is blocked.

## Tech stack

- Frontend: HTML, CSS, and vanilla JavaScript.
- Backend: Node.js HTTP server.
- Persistence: JSON file store seeded on first run.
- Testing: Node test runner and native `fetch`.
- Deployment: Docker and Render blueprint.

## Local development

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:8080` after the server starts.

## Useful scripts

```bash
npm run lint
npm test
npm run build
npm start
```

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service health check |
| GET | `/api/dashboard` | Aggregate operating metrics |
| GET | `/api/members` | List members |
| POST | `/api/members` | Create a member |
| PATCH | `/api/members/:id` | Update a member |
| DELETE | `/api/members/:id` | Delete a member |
| POST | `/api/check-ins` | Record a member check-in |
| GET | `/api/plans` | List plans |
| GET | `/api/classes` | List classes |
| GET | `/api/payments` | List payments |

## Deployment

### Docker

```bash
docker build -t gym-management .
docker run -p 8080:8080 -e PORT=8080 gym-management
```

Open `http://localhost:8080`.

### Render

1. Push this repository to GitHub.
2. In Render, choose **New +** > **Blueprint**.
3. Select this repository.
4. Render will read `render.yaml`, build the Docker image, and deploy the app.

For durable production data, mount a persistent disk and point `DATA_FILE` to that disk path.

## Production notes

- Replace JSON persistence with Postgres or another managed database before running a large gym.
- Add authentication/authorization before exposing member data publicly.
- Configure a persistent volume if using the included JSON store in production.
