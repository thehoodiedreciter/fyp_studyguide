# API test requests (Stages 1 and 2)

Ready-to-paste **Windows PowerShell** examples for every endpoint. Start the server first (`npm start`) and load the sample data (`database/schema.sql`, then `database/seed.sql`).

Every error reply has the same shape: `{ "error": "message" }`.

| Status | Meaning |
|---|---|
| 400 | Invalid input or ID |
| 401 | Not logged in, or the token is invalid or expired |
| 403 | Wrong role, or not the creator of the item |
| 404 | The item doesn't exist (students also get 404 for drafts) |
| 409 | The action breaks a rule (e.g. publishing an empty deck, or reviewing a card that isn't due) |
| 500 | Unexpected server error (details are logged on the server only) |

---

## 0. Helper (paste this first)

`Call` sends a JSON request and always returns `Status` and `Body`, even for error replies.

```powershell
$Base = 'http://localhost:3000'
function Call([string]$Method, [string]$Path, $Body = $null, [string]$Token = $null) {
  $params = @{ Method = $Method; Uri = "$Base$Path"; ContentType = 'application/json'; UseBasicParsing = $true; Headers = @{} }
  if ($Token) { $params.Headers.Authorization = "Bearer $Token" }
  if ($null -ne $Body) { $params.Body = ($Body | ConvertTo-Json -Depth 6) }
  try {
    $r = Invoke-WebRequest @params
    [pscustomobject]@{ Status = [int]$r.StatusCode; Body = ($r.Content | ConvertFrom-Json) }
  } catch {
    [pscustomobject]@{ Status = [int]$_.Exception.Response.StatusCode; Body = ($_.ErrorDetails.Message | ConvertFrom-Json) }
  }
}
```

Tip: to see a whole reply, pipe it to JSON: `Call GET '/api/student/progress' $null $StuToken | ConvertTo-Json -Depth 6`.

---

## 1. Authentication

```powershell
# Register a student -> 201 { user }
Call POST '/api/auth/register' @{ fullName='Aisha Bello'; loginId='CST/21/COM/00045'; password='Secret123'; role='student' }

# Register a lecturer (needs LECTURER_INVITE_CODE from .env) -> 201; wrong or missing code -> 403
Call POST '/api/auth/register' @{ fullName='Dr. Musa Ibrahim'; loginId='BUK-STAFF-0456'; password='Secret123'; role='lecturer'; inviteCode='your-invite-code' }

# Log in as the demo lecturer and the demo student, keeping both tokens -> 200 { token, user }
$LecToken = (Call POST '/api/auth/login' @{ loginId='LEC-DEMO-001'; password='Demo@1234' }).Body.token
$StuToken = (Call POST '/api/auth/login' @{ loginId='CST/20/COM/00001'; password='Demo@1234' }).Body.token

# Who am I? -> 200 { user }
Call GET '/api/auth/me' $null $StuToken
```

## 2. Role check: a student is refused on a lecturer route

```powershell
Call POST '/api/lecturer/decks' @{ courseCode='CSC 201'; title='Sneaky deck' } $StuToken
# Status: 403   Body: { "error": "Only lecturers can do this." }

Call GET '/api/lecturer/results' $null $StuToken      # 403
Call GET '/api/student/decks' $null $LecToken         # 403 (lecturers can't use student routes)
Call GET '/api/student/decks'                         # 401 (no token)
```

## 3. Courses (any logged-in user)

```powershell
Call GET '/api/courses' $null $StuToken                                   # 200 { departments: [{ department, courses: [...] }] }
Call GET '/api/courses?department=Software%20Engineering' $null $StuToken # 200, one department
Call GET '/api/courses?department=Medicine' $null $StuToken               # 400
```

---

## 4. Lecturer: decks and cards

```powershell
# My decks -> 200 { decks: [...] }
Call GET '/api/lecturer/decks' $null $LecToken

# Create a deck. It always starts as a draft. -> 201 { deck }
$deck = (Call POST '/api/lecturer/decks' @{ courseCode='CSC 305'; title='SQL Basics' } $LecToken).Body.deck
$DeckId = $deck.deckId

# Publishing an empty deck is refused -> 409
Call PATCH "/api/lecturer/decks/$DeckId/status" @{ status='published' } $LecToken

# Add cards -> 201 { card }
$CardId = (Call POST "/api/lecturer/decks/$DeckId/cards" @{ front='What does SQL stand for?'; back='Structured Query Language' } $LecToken).Body.card.cardId
Call POST "/api/lecturer/decks/$DeckId/cards" @{ front='What is a primary key?'; back='A column that uniquely identifies each row.' } $LecToken

# View my deck with its cards -> 200 { deck, cards }
Call GET "/api/lecturer/decks/$DeckId" $null $LecToken

# Edit the deck -> 200 { deck }
Call PUT "/api/lecturer/decks/$DeckId" @{ courseCode='CSC 305'; title='SQL Basics (Week 1)' } $LecToken

# Edit a card -> 200 { card }
Call PUT "/api/lecturer/cards/$CardId" @{ front='What does SQL stand for?'; back='Structured Query Language (SQL)' } $LecToken

# Publish, then unpublish -> 200 { deck }
Call PATCH "/api/lecturer/decks/$DeckId/status" @{ status='published' } $LecToken
Call PATCH "/api/lecturer/decks/$DeckId/status" @{ status='draft' } $LecToken

# Delete a card -> 200 (the last card of a PUBLISHED deck -> 409)
Call DELETE "/api/lecturer/cards/$CardId" $null $LecToken

# Delete the deck and all its cards -> 200
Call DELETE "/api/lecturer/decks/$DeckId" $null $LecToken
```

Validation and ownership examples:

```powershell
Call POST '/api/lecturer/decks' @{ courseCode='XYZ 999'; title='Bad course' } $LecToken   # 400 Unknown course
Call POST '/api/lecturer/decks' @{ title='' } $LecToken                                     # 400
Call GET '/api/lecturer/decks/abc' $null $LecToken                                          # 400 bad ID
Call GET '/api/lecturer/decks/999999' $null $LecToken                                       # 404
# A deck created by ANOTHER lecturer -> 403 for GET, PUT, PATCH and DELETE
```

## 5. Lecturer: quizzes and questions

```powershell
# My quizzes -> 200 { quizzes: [...] }
Call GET '/api/lecturer/quizzes' $null $LecToken

# Create a quiz (draft) -> 201 { quiz }
$QuizId = (Call POST '/api/lecturer/quizzes' @{ courseCode='CSC 305'; title='SQL Quiz 1' } $LecToken).Body.quiz.quizId

# Add questions (exactly 4 options, correctIndex 0-3, explanation optional) -> 201 { question }
$QId = (Call POST "/api/lecturer/quizzes/$QuizId/questions" @{
  text = 'Which SQL command reads data?'
  options = @('INSERT', 'SELECT', 'UPDATE', 'DELETE')
  correctIndex = 1
  explanation = 'SELECT retrieves rows from a table.'
} $LecToken).Body.question.questionId

Call POST "/api/lecturer/quizzes/$QuizId/questions" @{ text='Which clause filters rows?'; options=@('ORDER BY','GROUP BY','WHERE','FROM'); correctIndex=2 } $LecToken

# Invalid question -> 400 (only 3 options)
Call POST "/api/lecturer/quizzes/$QuizId/questions" @{ text='Bad'; options=@('a','b','c'); correctIndex=0 } $LecToken

# View my quiz, including answers -> 200 { quiz, questions }
Call GET "/api/lecturer/quizzes/$QuizId" $null $LecToken

# Edit the quiz and a question -> 200
Call PUT "/api/lecturer/quizzes/$QuizId" @{ courseCode='CSC 305'; title='SQL Quiz 1 (revised)' } $LecToken
Call PUT "/api/lecturer/questions/$QId" @{ text='Which SQL command reads data from a table?'; options=@('INSERT','SELECT','UPDATE','DELETE'); correctIndex=1; explanation='SELECT reads rows.' } $LecToken

# Publish -> 200 (an empty quiz -> 409)
Call PATCH "/api/lecturer/quizzes/$QuizId/status" @{ status='published' } $LecToken

# Delete a question -> 200 (the last question of a PUBLISHED quiz -> 409)
# Call DELETE "/api/lecturer/questions/$QId" $null $LecToken

# Delete a quiz, with its questions and attempts -> 200
# Call DELETE "/api/lecturer/quizzes/$QuizId" $null $LecToken
```

## 6. Lecturer: anonymous results

```powershell
# One quiz -> 200 { result: { quizId, title, courseCode, status, attempts, averageScore, highestScore, lowestScore } }
Call GET "/api/lecturer/quizzes/$QuizId/results" $null $LecToken

# All my quizzes -> 200 { results: [...] }
Call GET '/api/lecturer/results' $null $LecToken
```

The replies never include student names, login IDs or user IDs. The scores are `null` when a quiz has no attempts yet.

---

## 7. Student: browse and search (published items only)

```powershell
Call GET '/api/student/decks' $null $StuToken                                         # every published deck
Call GET '/api/student/decks?department=Computer%20Science' $null $StuToken
Call GET '/api/student/decks?courseCode=CSC%20201' $null $StuToken
Call GET '/api/student/decks?department=Computer%20Science&q=basics' $null $StuToken   # q = part of the title
Call GET '/api/student/quizzes?courseCode=CSC%20301' $null $StuToken
Call GET '/api/student/decks?department=Law' $null $StuToken                          # 400
```

Draft items (e.g. the sample SEN 201 deck and quiz) never appear here.

## 8. Student: Leitner study

```powershell
# Find a deck, then get the cards due today -> 200 { deck, today, cards: [{ cardId, front, back, box, isNew }] }
$StudyDeckId = (Call GET '/api/student/decks?courseCode=CSC%20201' $null $StuToken).Body.decks[0].deckId
$due = (Call GET "/api/student/decks/$StudyDeckId/due" $null $StuToken).Body
$due.cards | Format-Table cardId, box, isNew, front

# Review a card -> 200 { cardId, known, box, dueDate, mastered }
Call POST "/api/student/cards/$($due.cards[0].cardId)/review" @{ known = $true } $StuToken   # Box 1 -> 2, due in 2 days
Call POST "/api/student/cards/$($due.cards[1].cardId)/review" @{ known = $false } $StuToken  # back to Box 1, due tomorrow

# Reviewing the same card again before it's due -> 409
Call POST "/api/student/cards/$($due.cards[0].cardId)/review" @{ known = $true } $StuToken

# Invalid body -> 400
Call POST "/api/student/cards/$($due.cards[0].cardId)/review" @{ known = 'yes' } $StuToken
```

## 9. Student: taking a quiz

```powershell
# Find a quiz and get its questions, WITHOUT answers -> 200 { quiz, questions: [{ questionId, text, options }] }
$TakeQuizId = (Call GET '/api/student/quizzes?courseCode=CSC%20201' $null $StuToken).Body.quizzes[0].quizId
$quiz = (Call GET "/api/student/quizzes/$TakeQuizId" $null $StuToken).Body
$quiz.questions | Format-Table questionId, text

# Instant feedback for one answer -> 200 { questionId, selectedIndex, correct, correctIndex, explanation }
$q1 = $quiz.questions[0].questionId
Call POST "/api/student/quizzes/$TakeQuizId/questions/$q1/check" @{ selectedIndex = 1 } $StuToken

# Submit the finished quiz. The server recomputes the score and stores the attempt.
# -> 201 { attemptId, quizId, correctCount, totalQuestions, score, results: [...] }
$answers = @($quiz.questions | ForEach-Object { @{ questionId = $_.questionId; selectedIndex = 1 } })
Call POST "/api/student/quizzes/$TakeQuizId/submit" @{ answers = $answers } $StuToken

# A question that is not in this quiz -> 400
Call POST "/api/student/quizzes/$TakeQuizId/submit" @{ answers = @(@{ questionId = 999999; selectedIndex = 0 }) } $StuToken
```

Unanswered questions count as wrong. Any `score` sent by the browser is ignored.

## 10. Student: progress (own data only)

```powershell
# -> 200 { today, courses: [{ courseCode, title, department, cardsStudied, cardsDue, cardsMastered,
#                               quizzes: [{ quizId, title, attempts, bestScore, lastScore, lastAttemptAt }] }] }
Call GET '/api/student/progress' $null $StuToken | ConvertTo-Json -Depth 6
Call GET '/api/student/progress?courseCode=CSC%20201' $null $StuToken | ConvertTo-Json -Depth 6
```

---

## curl.exe equivalents (a few examples)

In Windows PowerShell 5.1, escape the quotes inside JSON as `\"`.

```powershell
curl.exe -i -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" --data-raw '{\"loginId\":\"CST/20/COM/00001\",\"password\":\"Demo@1234\"}'

# Student token on a lecturer route -> HTTP/1.1 403 Forbidden
curl.exe -i -X POST http://localhost:3000/api/lecturer/decks -H "Authorization: Bearer PASTE_STUDENT_TOKEN" -H "Content-Type: application/json" --data-raw '{\"courseCode\":\"CSC 201\",\"title\":\"Sneaky\"}'

curl.exe -i "http://localhost:3000/api/student/decks?department=Computer%20Science" -H "Authorization: Bearer PASTE_STUDENT_TOKEN"
```
