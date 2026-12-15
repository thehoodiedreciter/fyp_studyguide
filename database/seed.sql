-- =====================================================================
-- BUK Study Guide: SAMPLE DATA (for demonstration only)
--
-- Everything in this file is sample data for development and demos.
-- Course titles, and the course codes for Software Engineering,
-- Cyber Security and Information Technology, are ILLUSTRATIVE ONLY
-- and are not the official BUK course list.
--
-- Run AFTER schema.sql:  mysql -u root -p < database/seed.sql
--
-- Demo accounts (password for both: Demo@1234)
--   Lecturer  loginId: LEC-DEMO-001
--   Student   loginId: CST/20/COM/00001
-- Only bcrypt hashes are stored here, never plain-text passwords.
-- =====================================================================

USE buk_studyguide;

-- ---------------------------------------------------------------------
-- SAMPLE DATA: courses (four departments of the Faculty of Computing)
-- ---------------------------------------------------------------------
INSERT INTO courses (courseCode, title, department) VALUES
  -- Computer Science (codes as given; titles illustrative)
  ('CSC 201', 'Computer Programming I',                 'Computer Science'),
  ('CSC 301', 'Data Structures and Algorithms',         'Computer Science'),
  ('CSC 305', 'Database Management Systems',            'Computer Science'),
  ('CSC 401', 'Computer Networks',                      'Computer Science'),
  -- Software Engineering (illustrative codes)
  ('SEN 201', 'Introduction to Software Engineering',   'Software Engineering'),
  ('SEN 301', 'Software Requirements Engineering',      'Software Engineering'),
  ('SEN 401', 'Software Testing and Quality Assurance', 'Software Engineering'),
  -- Cyber Security (illustrative codes)
  ('CYB 201', 'Introduction to Cyber Security',         'Cyber Security'),
  ('CYB 301', 'Applied Cryptography',                   'Cyber Security'),
  ('CYB 401', 'Network Security',                       'Cyber Security'),
  -- Information Technology (illustrative codes)
  ('IFT 201', 'Introduction to Information Technology', 'Information Technology'),
  ('IFT 301', 'Web Technologies',                       'Information Technology'),
  ('IFT 401', 'IT Project Management',                  'Information Technology');

-- ---------------------------------------------------------------------
-- SAMPLE DATA: demo users (password for both: Demo@1234)
-- ---------------------------------------------------------------------
INSERT INTO users (fullName, role, loginId, passwordHash) VALUES
  ('Dr. Demo Lecturer (Sample)', 'lecturer', 'LEC-DEMO-001',
   '$2b$10$VgREw66MGqsogDQxOxyFuO7BM47Ah9LmGzlifqBlozo9/ulfJ/jRC');
SET @lecturerId = LAST_INSERT_ID();

INSERT INTO users (fullName, role, loginId, passwordHash) VALUES
  ('Demo Student (Sample)', 'student', 'CST/20/COM/00001',
   '$2b$10$ywWIsVv9mJL/GOVZkeJFY.RLz8JWDOLadEPx5JfHKg.cPNbfB6qKy');

-- ---------------------------------------------------------------------
-- SAMPLE DATA: CSC 201 (published deck and published quiz)
-- ---------------------------------------------------------------------
INSERT INTO decks (courseCode, title, status, createdBy) VALUES
  ('CSC 201', 'Programming Basics (Sample)', 'published', @lecturerId);
SET @deckId = LAST_INSERT_ID();

INSERT INTO cards (deckId, front, back) VALUES
  (@deckId, 'What is a variable?',
            'A named storage location in memory that holds a value which can change while the program runs.'),
  (@deckId, 'What is an algorithm?',
            'A finite, ordered set of well-defined steps for solving a problem.'),
  (@deckId, 'What does a compiler do?',
            'It translates the whole source program into machine code before the program is run.'),
  (@deckId, 'What is a loop?',
            'A control structure that repeats a block of statements while a condition is true.'),
  (@deckId, 'What is a function?',
            'A named, reusable block of code that performs a task and can return a value.');

INSERT INTO quizzes (courseCode, title, status, createdBy) VALUES
  ('CSC 201', 'Programming Basics Quiz (Sample)', 'published', @lecturerId);
SET @quizId = LAST_INSERT_ID();

INSERT INTO questions (quizId, text, options, correctIndex, explanation) VALUES
  (@quizId, 'Which of these is a loop structure in most programming languages?',
            JSON_ARRAY('if', 'while', 'switch', 'return'), 1,
            'A while loop repeats its body as long as its condition is true.'),
  (@quizId, 'What does a compiler produce from source code?',
            JSON_ARRAY('A flowchart', 'Pseudocode', 'Machine code', 'A database'), 2,
            'A compiler translates source code into machine code.'),
  (@quizId, 'Which data type is best for storing the value 3.14?',
            JSON_ARRAY('Integer', 'Boolean', 'Character', 'Floating point'), 3,
            NULL),
  (@quizId, 'What is the result of 7 % 3 (remainder) in most languages?',
            JSON_ARRAY('1', '2', '3', '0'), 0,
            '7 divided by 3 is 2 remainder 1.');

-- ---------------------------------------------------------------------
-- SAMPLE DATA: CSC 301 (published deck and published quiz)
-- ---------------------------------------------------------------------
INSERT INTO decks (courseCode, title, status, createdBy) VALUES
  ('CSC 301', 'Data Structures Essentials (Sample)', 'published', @lecturerId);
SET @deckId = LAST_INSERT_ID();

INSERT INTO cards (deckId, front, back) VALUES
  (@deckId, 'What is a stack?',
            'A Last-In-First-Out (LIFO) collection: items are added and removed at the top.'),
  (@deckId, 'What is a queue?',
            'A First-In-First-Out (FIFO) collection: items join at the rear and leave from the front.'),
  (@deckId, 'What is the time complexity of binary search?',
            'O(log n), because the search range is halved at every step.'),
  (@deckId, 'What is a linked list?',
            'A sequence of nodes where each node stores a value and a reference to the next node.');

INSERT INTO quizzes (courseCode, title, status, createdBy) VALUES
  ('CSC 301', 'Data Structures Quiz (Sample)', 'published', @lecturerId);
SET @quizId = LAST_INSERT_ID();

INSERT INTO questions (quizId, text, options, correctIndex, explanation) VALUES
  (@quizId, 'Which data structure follows the LIFO principle?',
            JSON_ARRAY('Queue', 'Stack', 'Array', 'Tree'), 1,
            'Stacks remove the most recently added item first.'),
  (@quizId, 'Binary search requires the data to be:',
            JSON_ARRAY('Sorted', 'Stored in a linked list', 'Unique', 'Numeric only'), 0,
            'Binary search only works on sorted data.'),
  (@quizId, 'Which operation adds an item to a queue?',
            JSON_ARRAY('Push', 'Pop', 'Enqueue', 'Peek'), 2,
            NULL);

-- ---------------------------------------------------------------------
-- SAMPLE DATA: SEN 201 (DRAFT deck and DRAFT quiz, not visible to students)
-- ---------------------------------------------------------------------
INSERT INTO decks (courseCode, title, status, createdBy) VALUES
  ('SEN 201', 'Software Process Models (Sample, Draft)', 'draft', @lecturerId);
SET @deckId = LAST_INSERT_ID();

INSERT INTO cards (deckId, front, back) VALUES
  (@deckId, 'What is the Waterfall model?',
            'A linear process model where each phase is finished before the next begins.'),
  (@deckId, 'What is Agile development?',
            'An iterative approach that delivers working software in short cycles with frequent feedback.'),
  (@deckId, 'What is a software requirement?',
            'A statement of a service the system must provide or a constraint it must satisfy.');

INSERT INTO quizzes (courseCode, title, status, createdBy) VALUES
  ('SEN 201', 'Software Process Quiz (Sample, Draft)', 'draft', @lecturerId);
SET @quizId = LAST_INSERT_ID();

INSERT INTO questions (quizId, text, options, correctIndex, explanation) VALUES
  (@quizId, 'Which model completes each phase fully before starting the next?',
            JSON_ARRAY('Spiral', 'Agile', 'Waterfall', 'Prototyping'), 2,
            'Waterfall is strictly sequential.'),
  (@quizId, 'Agile development delivers software in:',
            JSON_ARRAY('One final release', 'Short iterations', 'Random order', 'Only after full documentation'), 1,
            NULL);
