# CDA-Insaaf — Employee Grievance Portal

> **CDA-Insaaf** is an enterprise web portal built for the Capital Development Authority (CDA) to modernize internal employee grievance handling using a **MERN stack** (MongoDB, Express, React, Node.js).

---

## Project Structure

```
d:/CDA/
├── client/                  # React + Vite frontend
│   └── src/
│       ├── api/             # Axios instance + Socket.io client
│       ├── store/           # Zustand global state
│       ├── pages/
│       │   ├── auth/        # Login, Register, Forgot Password
│       │   ├── employee/    # Dashboard, Submit Complaint, My Complaints
│       │   ├── admin/       # Dept Admin Dashboard, Queue
│       │   ├── superadmin/  # Super Admin Dashboard, Users, Reports
│       │   └── shared/      # Complaint Detail (all roles)
│       └── App.jsx          # Router + RBAC guards
│
├── server/                  # Node.js + Express backend
│   └── src/
│       ├── config/          # db.js, socket.js
│       ├── models/          # User, Complaint, Notification
│       ├── controllers/     # auth, user, complaint, admin, notification, report
│       ├── routes/          # auth, user, complaint, admin, notification, report
│       ├── middleware/       # auth (JWT+RBAC), errorHandler, upload (Multer)
│       └── index.js         # App entry point
│
└── docs/                    # Authoritative SRS documents
```

---

## Quick Start

### Prerequisites
- Node.js v18+
- MongoDB Atlas account (or local MongoDB)

### Server
```bash
cd server
cp .env.example .env       # Fill in MONGODB_URI and JWT_SECRET
npm install
npm run dev                # Starts on http://localhost:5000
```

### Client
```bash
cd client
npm install
npm run dev                # Starts on http://localhost:5173
```

---

## User Roles
| Role | Access |
|---|---|
| **Employee** | Submit grievances, track status, give feedback |
| **Department Admin** | Manage dept queue, resolve/transfer tickets |
| **Super Admin** | Full access: users, reports, identity reveals |

---

## Tech Stack
- **Runtime**: Node.js + Express.js
- **Database**: MongoDB Atlas + Mongoose
- **Frontend**: React + Vite + Zustand
- **Real-time**: Socket.io
- **Auth**: JWT + Bcrypt
- **File Uploads**: Multer

---

*Built per SRS specifications — all 80 functional requirements (SRS-1 to SRS-80) mapped.*
