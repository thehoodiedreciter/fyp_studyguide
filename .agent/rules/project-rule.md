# BUK flashcard and quiz web app: project rules

## Project
Final year project: "A Web Application for Lecturer-Created Flashcards and Quizzes in the Faculty of Computing, Bayero University, Kano". Lecturers create course-linked flashcard decks and multiple-choice quizzes. Students study with Leitner-style spaced review, take quizzes with instant feedback and track their progress. Scope: only the Faculty of Computing (departments: Computer Science, Software Engineering, Cyber Security, Information Technology). Two roles only: lecturer and student.

## Technology (strict)
- Front end: plain HTML5, CSS3 and JavaScript ES modules. No frameworks, no CDNs, no external fonts or libraries.
- Back end: Node.js with Express, REST API returning JSON. Database: MySQL via mysql2, parameterised queries only.
- Passwords: bcrypt. Login: JSON Web Tokens in the Authorization header, kept in sessionStorage.
- Config: dotenv. Allowed packages only: express, mysql2, bcrypt, jsonwebtoken, dotenv (helmet optional). Express serves the public/ folder.

## Front-end rules (strict)
- All interface markup lives in .html files. Never use innerHTML, outerHTML, insertAdjacentHTML or document.write, and never build HTML strings in JavaScript.
- For repeated items use <template> elements and clone them; set text with textContent; set attributes with the DOM API.
- Keep HTML, CSS and JavaScript in separate files and small modules (api.js, auth.js, one script per page).
- Design: navy primary (#0B2A4A), teal accent (#0F9D9A), light backgrounds, high contrast, mobile-first responsive layout, light pages.

## Security
Hash passwords. Check the user's role on the server for every protected route. Use parameterised SQL and validate all input. Never return password hashes. No secrets in code: use .env and provide .env.example.

## Leitner rules
Boxes 1 to 5 with intervals 1, 2, 4, 7 and 14 days, kept in one config file. A new card starts in Box 1 and is due immediately. Known moves the card up one box (maximum 5). Not known returns it to Box 1. dueDate = today + the box interval. A card in Box 5 counts as mastered.

## Do not build
AI features, offline mode, native apps, CSV import, student-created decks, gamification, other faculties, an admin role, social features.

## Working style
Beginner-friendly code with clear comments and small modules. Stay inside the folders named in the task. Run the tests before saying a task is finished. Do not add packages outside the allowed list. If something is unclear, ask instead of guessing.