# FastFile

Send big files (50 MB and up) to other registered users. Built with **Next.js 16** (frontend and backend in one app) and **MongoDB**, where the files themselves are stored in the database with **GridFS**.

- Email and password sign-up and sign-in
- Search for any registered user by name or email and pick them as the recipient
- Upload images, video, audio, PDFs, Office documents, text files and archives (up to 100 MB by default) with a live progress bar
- Recipients see their files in their **Inbox** and download them. **Once the recipient downloads a file, it is deleted from the database.** Senders see their history under **Sent**, including whether each file has been downloaded
- Neon dark theme that works on phones, tablets and desktops

## Requirements

- Node.js 20.9 or newer
- A MongoDB database. Either one works:
  - **Local:** MongoDB Community Server, running on `mongodb://127.0.0.1:27017`
  - **Free cloud:** a MongoDB Atlas **M0** cluster (free forever, no card needed, 512 MB of storage, enough for roughly 5–10 files of 50 MB)

## Setup

```bash
npm install
cp .env.example .env.local   # on Windows PowerShell: Copy-Item .env.example .env.local
```

Fill in `.env.local`:

| Variable        | What it is                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------- |
| `MONGODB_URI`   | Connection string. Local: `mongodb://127.0.0.1:27017/fastfile`. Atlas: copy it from **Connect → Drivers** |
| `AUTH_SECRET`   | 32+ random characters used to sign session cookies. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `MAX_UPLOAD_MB` | Largest file a user can send, in MB (default `100`)                                            |

The app creates the database, collections and indexes automatically on first use.

### Using MongoDB Atlas (free) and deploying to Vercel

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for step-by-step instructions: creating a free Atlas cluster, updating `MONGODB_URI`, and putting the app live on Vercel.

## Run

```bash
npm run dev            # development, http://localhost:3000
npm run build && npm start   # production
```

Try it with two browser profiles (or one normal and one private window): sign up as two different users, send a file from one, and download it as the other.

> **Running a production build over plain HTTP?** In production (`npm start`) the session cookie is marked `Secure`, so browsers only keep it over HTTPS or on `localhost`. To demo from another device on your network, use `npm run dev` or put the app behind HTTPS.

> **Hosting note:** large files work on Vercel too, because uploads are sent in 4 MB pieces, under Vercel's 4.5 MB request limit. See [DEPLOYMENT.md](DEPLOYMENT.md).

## How it works

- **Auth:** passwords are hashed with bcrypt. Signing in sets a 7-day, httpOnly, `SameSite=Lax` cookie holding a signed JWT (HS256, `AUTH_SECRET`).
- **Upload (chunked):** the browser starts an upload (`POST /api/files/uploads`); the server checks the session, recipient, file type and size. The browser then sends the file in **4 MB pieces** (`PUT …/chunks/:n`), each written straight into GridFS as one chunk, so no request is bigger than 4 MB and the server never holds the whole file in memory. A failed piece is retried. When every piece has arrived, `POST …/complete` creates the GridFS file record; only then does it appear in the recipient's inbox. Cancelled uploads are deleted immediately, and abandoned ones after 24 hours.
- **File types:** an allowlist of extensions (see `src/lib/files/allowed-types.ts`). The stored content type comes from the extension, not from what the browser claims. Executables and scripts are rejected.
- **Download:** `GET /api/files/:id/download` streams the file back. Only the file's sender or recipient can download it. Anyone else gets a 404.
- **Delete after download:** when the *recipient's* download finishes, the file's contents (its GridFS chunks) are deleted and it's marked as downloaded. A small record (name, size, dates) stays so the sender's **Sent** page can show it was delivered. A cancelled or failed download deletes nothing, so the recipient can retry. A sender downloading their own file deletes nothing either.

## API

| Method | Route                         | Purpose                                         |
| ------ | ----------------------------- | ----------------------------------------------- |
| POST   | `/api/auth/signup`            | `{ name, email, password }` → creates account, signs in |
| POST   | `/api/auth/login`             | `{ email, password }` → signs in                |
| POST   | `/api/auth/logout`            | Signs out                                       |
| GET    | `/api/users/search?q=`        | Up to 8 users matching name or email (excludes you) |
| POST   | `/api/files/uploads`          | `{ recipientId, fileName, size }` → starts an upload, returns `uploadId`, `chunkSize`, `chunkCount` |
| PUT    | `/api/files/uploads/:id/chunks/:n` | Raw bytes of piece `n` (exactly `chunkSize`, except the last) |
| POST   | `/api/files/uploads/:id/complete` | Publishes the file once all pieces have arrived |
| DELETE | `/api/files/uploads/:id`      | Cancels an unfinished upload and deletes its pieces |
| GET    | `/api/files/:id/download`     | Downloads a file you sent or received. Deleted after the recipient downloads it |

## Project structure

```
src/
  app/
    (auth)/            login and signup pages (centered card layout)
    (app)/             signed-in area: dashboard (inbox), send, sent + shared nav layout
    api/               route handlers: auth, user search, upload, download
    globals.css        theme tokens (colours, glows, fonts): the single source of styling
    layout.tsx, page.tsx, not-found.tsx, icon.svg
  components/
    ui/                Button, Input, Card, Badge, Alert, ProgressBar, Skeleton, EmptyState, Logo, icons
    layout/            navigation (top bar on desktop, bottom tabs on mobile), user menu, page header
    auth/              shared sign-in / sign-up form
    send/              recipient search, file drop zone, send form with progress
    files/             file list, download button and file-type icons
  lib/
    db.ts              MongoDB client + GridFS bucket + indexes
    auth/              session cookie (JWT), password hashing, current user, validation
    files/             allowed types, chunked uploads (server + browser), GridFS download/list
    users.ts           user lookup, creation and search
```
