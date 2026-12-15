# API reference (Stage 1)

Base URL: `http://localhost:3000`. All requests and responses use JSON.
Errors always look like `{ "error": "message" }`.
A `user` object is always `{ userId, fullName, role, loginId }`. Password hashes are never returned.

Protected routes need the header `Authorization: Bearer <token>`. You get the token from login, and it is valid for 2 hours.

| Method | Path | Access | Success | Errors |
|---|---|---|---|---|
| POST | `/api/auth/register` | public | 201 `{ user }` | 400 invalid input · 403 wrong/missing lecturer invite code · 409 login ID taken |
| POST | `/api/auth/login` | public | 200 `{ token, user }` | 400 missing fields · 401 invalid login ID or password |
| GET | `/api/auth/me` | any logged-in user | 200 `{ user }` | 401 no/invalid/expired token |
| GET | `/api/lecturer/ping` | lecturer only | 200 `{ message, user }` | 401 not logged in · 403 not a lecturer |

## POST /api/auth/register

```json
{
  "fullName": "Aisha Bello",
  "loginId": "CST/21/COM/00045",
  "password": "Secret123",
  "role": "student",
  "inviteCode": "only needed when role is lecturer"
}
```

Rules:
- `fullName`: 2 to 100 characters
- `loginId`: 3 to 30 characters from letters, digits and `/ - _ .`. It is a staff ID for lecturers and a registration number for students.
- `password`: 8 to 72 bytes
- `role`: `lecturer` or `student`

## POST /api/auth/login

```json
{ "loginId": "CST/20/COM/00001", "password": "Demo@1234" }
```

## curl examples

These use `curl.exe`, which ships with Windows 10 and later. In PowerShell, type `curl.exe` and not `curl`.

```powershell
# Register a student
curl.exe -i -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" --data-raw '{\"fullName\":\"Aisha Bello\",\"loginId\":\"CST/21/COM/00045\",\"password\":\"Secret123\",\"role\":\"student\"}'

# Log in (copy the "token" value from the reply)
curl.exe -i -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" --data-raw '{\"loginId\":\"CST/20/COM/00001\",\"password\":\"Demo@1234\"}'

# Student token on a lecturer-only route -> HTTP/1.1 403 Forbidden
curl.exe -i http://localhost:3000/api/lecturer/ping -H "Authorization: Bearer PASTE_STUDENT_TOKEN_HERE"
```
