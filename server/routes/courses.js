// server/routes/courses.js
// GET /api/courses?department=   (any logged-in user)
// Lists courses grouped by department (FR8). Lecturers use the same list
// when choosing a course for a new deck or quiz.

const express = require('express');
const authenticate = require('../middleware/authenticate');
const data = require('../db/dataAccess');
const v = require('../services/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res) => {
  const { department } = v.assertValid(v.validateSearch({ department: req.query.department }));
  const courses = await data.listCourses(department);

  // Group into [{ department, courses: [...] }] in the official order.
  const departments = v.DEPARTMENTS
    .filter((name) => !department || name === department)
    .map((name) => ({
      department: name,
      courses: courses.filter((c) => c.department === name)
    }));

  res.json({ departments });
});

module.exports = router;
