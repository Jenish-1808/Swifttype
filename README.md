# SwiftType ⌨️
**AI-Powered Typing Performance Studio**

SwiftType is a full-stack typing application built with React, Django, and OpenAI. It tracks your typing speed (WPM), accuracy, and mistakes, then uses AI to provide targeted feedback and generate custom practice word lists based on your weakest keystrokes.

---

## 🔒 Security & Deployment Status
This project has been hardened for production deployment:
* **Secrets protected**: `backend/.env` is ignored by git.
* **Database**: SQLite by default, easily swappable to PostgreSQL via `DATABASE_URL`.
* **Auth**: Secure JWT implementation with token rotation and blacklisting.
* **Production-ready**: Configured with `gunicorn`, `whitenoise`, and `django-cors-headers`.

## 🚀 Deployment Guide

### Option 1: Render (Backend) + Vercel (Frontend) - **FREE**

#### Deploying the Backend (Render)
1. Fork/push this repository to GitHub.
2. Go to [Render.com](https://render.com) and create a new **Web Service**.
3. Connect your GitHub repo and select the `backend` directory (if Render asks, or set Root Directory to `backend`).
4. Settings:
   - **Environment**: Python
   - **Build Command**: `./build.sh`
   - **Start Command**: `gunicorn swifttype.wsgi --bind 0.0.0.0:$PORT`
5. **Environment Variables**:
   - `DJANGO_SECRET_KEY`: Generate a random string
   - `DEBUG`: `False`
   - `ALLOWED_HOSTS`: `.onrender.com`
   - `FRONTEND_URL`: `https://your-vercel-app.vercel.app` (Once you deploy frontend)
   - `OPENAI_API_KEY`: Your OpenAI key (Optional)

#### Deploying the Frontend (Vercel)
1. Go to [Vercel.com](https://vercel.com) and create a new Project.
2. Connect your repo and set **Root Directory** to `frontend`.
3. Vercel will auto-detect React (Create React App).
4. **Environment Variables**:
   - Change API calls in `api.js` and `auth.js` to point to your Render backend URL (e.g., replace `/api` with `https://your-backend.onrender.com/api`).
   *(Note: You'll need to update the `BASE` constant in `frontend/src/services/api.js` and `API_BASE` in `frontend/src/services/auth.js` to point to your deployed backend URL).*

---

## 💻 Local Development Setup

### 1. Backend (Django)

```bash
cd backend
python -m venv venv
# Activate venv:
# Windows: venv\Scripts\activate
# Mac/Linux: source venv/bin/activate

pip install -r requirements.txt

# Set up environment variables
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY if you want AI features

# Run migrations and start server
python manage.py migrate
python manage.py runserver
```

### 2. Frontend (React)

Open a new terminal:
```bash
cd frontend
npm install
npm start
```
The app will open at `http://localhost:3000`.

---

## 🧠 Features

- **Real-time Metrics**: Live WPM and accuracy tracking.
- **Adaptive Practice**: Automatically injects your most frequently missed words into the test.
- **AI Coach**: Analyzes your last 5-10 tests and mistake patterns to give you a personalized improvement plan.
- **Paste & Practice**: Paste any text (code, notes, articles) and extract the hardest words to practice.
- **Theme Generation**: Ask the AI for a themed word list (e.g., "medical terms" or "Harry Potter").
- **Global Leaderboard**: Compete with others across Easy, Medium, and Hard difficulties.

---

## 🛠 Tech Stack

- **Frontend**: React 18, pure CSS (Custom Properties, Flexbox/Grid, Animations).
- **Backend**: Django 4.2, Django REST Framework.
- **Auth**: djangorestframework-simplejwt (JWT Access/Refresh tokens).
- **AI**: OpenAI Python SDK (`gpt-4o-mini`).
- **Database**: SQLite (local) / PostgreSQL (production ready).
