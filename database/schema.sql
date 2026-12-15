-- =====================================================================
-- BUK Study Guide: database schema
-- Faculty of Computing, Bayero University, Kano
--
-- Run with:  mysql -u root -p < database/schema.sql
-- WARNING: this script DROPS and recreates every table, deleting all data.
-- Requires MySQL 8.0.16 or newer (CHECK constraints are enforced).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS buk_studyguide
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE buk_studyguide;

-- Drop tables in reverse order of dependency (children first).
DROP TABLE IF EXISTS quiz_attempts;
DROP TABLE IF EXISTS card_progress;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS quizzes;
DROP TABLE IF EXISTS cards;
DROP TABLE IF EXISTS decks;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS users;

-- ---------------------------------------------------------------------
-- users: lecturers and students (the only two roles)
-- loginId is a staff ID for lecturers or a registration number for students.
-- ---------------------------------------------------------------------
CREATE TABLE users (
  userId        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  fullName      VARCHAR(100) NOT NULL,
  role          ENUM('lecturer', 'student') NOT NULL,
  loginId       VARCHAR(30)  NOT NULL,
  passwordHash  CHAR(60)     NOT NULL,          -- bcrypt hashes are 60 characters
  createdAt     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (userId),
  UNIQUE KEY uq_users_loginId (loginId)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- courses: limited to the four departments of the Faculty of Computing
-- ---------------------------------------------------------------------
CREATE TABLE courses (
  courseCode  VARCHAR(10)  NOT NULL,             -- e.g. 'CSC 201'
  title       VARCHAR(150) NOT NULL,
  department  ENUM('Computer Science',
                   'Software Engineering',
                   'Cyber Security',
                   'Information Technology') NOT NULL,
  PRIMARY KEY (courseCode)
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- decks: flashcard decks created by lecturers for a course
-- ---------------------------------------------------------------------
CREATE TABLE decks (
  deckId      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  courseCode  VARCHAR(10)  NOT NULL,
  title       VARCHAR(150) NOT NULL,
  status      ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  createdBy   INT UNSIGNED NOT NULL,
  PRIMARY KEY (deckId),
  KEY idx_decks_course (courseCode),
  KEY idx_decks_createdBy (createdBy),
  CONSTRAINT fk_decks_course  FOREIGN KEY (courseCode) REFERENCES courses (courseCode)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_decks_creator FOREIGN KEY (createdBy)  REFERENCES users (userId)
    ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- cards: deleting a deck deletes its cards
-- ---------------------------------------------------------------------
CREATE TABLE cards (
  cardId  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  deckId  INT UNSIGNED NOT NULL,
  front   TEXT NOT NULL,
  back    TEXT NOT NULL,
  PRIMARY KEY (cardId),
  KEY idx_cards_deck (deckId),
  CONSTRAINT fk_cards_deck FOREIGN KEY (deckId) REFERENCES decks (deckId)
    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- quizzes: multiple-choice quizzes created by lecturers for a course
-- ---------------------------------------------------------------------
CREATE TABLE quizzes (
  quizId      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  courseCode  VARCHAR(10)  NOT NULL,
  title       VARCHAR(150) NOT NULL,
  status      ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  createdBy   INT UNSIGNED NOT NULL,
  PRIMARY KEY (quizId),
  KEY idx_quizzes_course (courseCode),
  KEY idx_quizzes_createdBy (createdBy),
  CONSTRAINT fk_quizzes_course  FOREIGN KEY (courseCode) REFERENCES courses (courseCode)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_quizzes_creator FOREIGN KEY (createdBy)  REFERENCES users (userId)
    ON DELETE RESTRICT
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- questions: exactly four options stored as a JSON array; deleting a
-- quiz deletes its questions. (The server also checks every option is a string.)
-- ---------------------------------------------------------------------
CREATE TABLE questions (
  questionId    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quizId        INT UNSIGNED NOT NULL,
  text          TEXT NOT NULL,
  options       JSON NOT NULL,
  correctIndex  TINYINT UNSIGNED NOT NULL,
  explanation   TEXT NULL,
  PRIMARY KEY (questionId),
  KEY idx_questions_quiz (quizId),
  CONSTRAINT chk_questions_options
    CHECK (JSON_TYPE(options) = 'ARRAY' AND JSON_LENGTH(options) = 4),
  CONSTRAINT chk_questions_correctIndex
    CHECK (correctIndex BETWEEN 0 AND 3),
  CONSTRAINT fk_questions_quiz FOREIGN KEY (quizId) REFERENCES quizzes (quizId)
    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- card_progress: Leitner box (1 to 5) and next due date per student per card
-- ---------------------------------------------------------------------
CREATE TABLE card_progress (
  userId   INT UNSIGNED NOT NULL,
  cardId   INT UNSIGNED NOT NULL,
  box      TINYINT UNSIGNED NOT NULL DEFAULT 1,
  dueDate  DATE NOT NULL,
  PRIMARY KEY (userId, cardId),
  KEY idx_progress_due (userId, dueDate),         -- fast "cards due today" lookups
  KEY idx_progress_card (cardId),
  CONSTRAINT chk_progress_box CHECK (box BETWEEN 1 AND 5),
  CONSTRAINT fk_progress_user FOREIGN KEY (userId) REFERENCES users (userId)
    ON DELETE CASCADE,
  CONSTRAINT fk_progress_card FOREIGN KEY (cardId) REFERENCES cards (cardId)
    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ---------------------------------------------------------------------
-- quiz_attempts: one row per completed quiz; score is a percentage
-- ---------------------------------------------------------------------
CREATE TABLE quiz_attempts (
  attemptId  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quizId     INT UNSIGNED NOT NULL,
  userId     INT UNSIGNED NOT NULL,
  score      DECIMAL(5, 2) NOT NULL,
  date       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (attemptId),
  KEY idx_attempts_quiz (quizId),
  KEY idx_attempts_user (userId),
  CONSTRAINT chk_attempts_score CHECK (score BETWEEN 0 AND 100),
  CONSTRAINT fk_attempts_quiz FOREIGN KEY (quizId) REFERENCES quizzes (quizId)
    ON DELETE CASCADE,
  CONSTRAINT fk_attempts_user FOREIGN KEY (userId) REFERENCES users (userId)
    ON DELETE CASCADE
) ENGINE = InnoDB;
