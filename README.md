# SmartMeet Web (`Smart-Meet-Web`)

Frontend web application for **SmartMeet** — an intelligent video conferencing platform featuring live gaze & posture tracking (**MediaPipe FaceMesh**), real-time **Stream Video & Chat**, organization management, and detailed post-meeting engagement reports.

## Project Background

This project originally began as a university Final Year Project (FYP), with the original repositories hosted at:
- **Original FYP Frontend:** https://github.com/BSEF22M020/Front
- **Original FYP Backend:** https://github.com/BSEF22M020/Backend

Now that university is complete, this repository is the **actively enhanced and maintained continuation** by the primary developer (**[Abdul-Ahad-hub](https://github.com/Abdul-Ahad-hub)**), featuring a refreshed Indigo + Teal + Slate UI, React 19 / Next.js 15 Stream SDK lifecycle fixes, unified MediaPipe engagement pipeline, and accurate CSV/PDF reporting.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS
- **Video & Chat:** `@stream-io/video-react-sdk`, `stream-chat-react`
- **Engagement Analytics:** `@mediapipe/face_mesh`

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your values:
   ```bash
   cp .env.example .env.local
   ```

3. **Run in development or production:**
   ```bash
   # Development
   npm run dev

   # Production build
   npm run build
   npm start
   ```

## Environment Variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Base URL of the `Smart-Meet-API` backend (defaults to `http://localhost:4000`) |
| `NEXT_PUBLIC_STREAM_KEY` | Stream Video/Chat public API key |
