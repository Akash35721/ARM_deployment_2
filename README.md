# Office Betting App

A premium, dynamic web application for office colleagues to play games and place virtual bets using a custom coin system. 

> **For AI Agents:** This documentation is designed to provide comprehensive context on the architecture, technical decisions, file structure, and data models for future AI-assisted development.

---

## 🏛️ Architecture & Conventions
This application is built and deployed as a **Monolithic Application**:
- **Backend**: FastAPI (Python) connected to Azure Cosmos DB for NoSQL.
  - **Constraint - DB Protection**: We explicitly rate-limit APIs (using `slowapi`) and enforce a strict `DatabaseRepository` pattern to prevent Cosmos DB Request Unit (RU) spikes caused by inefficient "vibe code".
- **Frontend**: React + Vite (TypeScript) with a custom Glassmorphism CSS design system.
  - **Constraint - Design**: Do NOT use TailwindCSS. All styling relies on Vanilla CSS (`index.css`) with micro-animations and vibrant gradients.
- **Deployment**: The frontend is compiled via Node and the static assets are served directly by FastAPI's `StaticFiles` at the root `/`. The stack is containerized using a multi-stage Dockerfile.

---

## 📁 File Structure & AI Context Map

### `/` (Root)
- `Dockerfile`: Multi-stage build. Stage 1 builds React. Stage 2 installs FastAPI, copies the built React dist into `/backend/static`, and exposes port `8000`.
- `.env`: Contains `COSMOS_CONNECTION_STRING`, `SECRET_KEY`, and `DAILY_ALLOWANCE_AMOUNT`.
- `.gitignore`: Unified gitignore for both Python and Node.js.
- `.dockerignore`: Excludes local dependencies (`node_modules`, `venv`), secrets (`.env`), and git history from the Docker build context to ensure fast builds and secure images.

### `/backend` (FastAPI)
- `main.py`: Entry point. Contains `slowapi` rate limiter, JWT `/token` generation, `/register`, `/wallet`, and the `/games/coinflip` endpoint. **Crucially, it mounts `StaticFiles` at `/` at the very bottom of the file.**
- `database.py`: Contains the `DatabaseRepository` class using the `azure-cosmos` async Python SDK. **Rule:** All DB interactions MUST route through this class. No raw queries in routes.
- `models.py`: Pydantic models mapping to CosmosDB documents. All DB models inherit from `CosmosModel` (which auto-generates a UUID `id`).
- `auth.py`: JWT token generation and password hashing (bcrypt/passlib).
- `config.py`: `pydantic-settings` class mapping to `.env` variables.
- `logger.py`: Structured standard Python logging.

### `/frontend` (React + Vite)
- `src/App.tsx`: The main SPA. Contains the Login view, Wallet dashboard, Leaderboard, and Coin Flip game logic. Currently uses mocked React state.
- `src/index.css`: The global stylesheet containing CSS variables for colors, `.glass-panel` utilities, and `@keyframes` for coin flipping and fading in.

---

## 💾 Data Models
1. **User (`users_container` partitioned by `/id`)**
   - `id` (str, UUID)
   - `username` (str)
   - `hashed_password` (str)
   - `created_at` (datetime)
2. **Wallet (`wallets_container` partitioned by `/user_id`)**
   - `id` (str, UUID)
   - `user_id` (str, maps to User.id)
   - `balance` (int)
   - `last_daily_allowance` (datetime)
   - `transactions` (List[Transaction]): Nested array of objects `{amount, description, timestamp}`.

---

## 🚀 Setup & Execution Instructions

### 1. Database Setup (Azure Cosmos DB)
1. In the Azure Portal, create an **Azure Cosmos DB for NoSQL** account (Serverless / Free Tier).
2. Set a **400 RU/s limit** to ensure you stay within the free tier.
3. Update the `.env` file in the root directory:
   ```env
   COSMOS_CONNECTION_STRING="your_cosmos_connection_string"
   SECRET_KEY="generate_a_random_secret_string"
   DATABASE_NAME="OfficeBettingDB"
   ```

### 2. Running Locally (Development Mode)

**Backend:**
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate  # Windows
# source venv/bin/activate # Mac/Linux
pip install -r requirements.txt
fastapi dev main.py
```
*API runs at `http://localhost:8000`. Swagger docs at `http://localhost:8000/docs`.*

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```
*Frontend runs at `http://localhost:5173`. Ensure React `fetch` calls point to `http://localhost:8000` in dev.*

### 3. Running via Docker (Production Monolith)

1. Build the Docker image:
   ```bash
   docker build -t office-betting-app .
   ```
2. Run the container:
   ```bash
   docker run -p 8000:8000 --env-file .env office-betting-app
   ```
3. Visit `http://localhost:8000`. FastAPI dynamically routes API calls and serves the React UI simultaneously.



// allowed regions ["uaenorth","eastasia","austriaeast","centralindia","malaysiawest"]

// allowed resources in azure : 
