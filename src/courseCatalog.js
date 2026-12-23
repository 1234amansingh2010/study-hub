export const UPLOAD_COURSES = ["School", "JEE", "NEET", "NDA", "CUET", "UPSC"];

export const CLASSES = [
  "Class 6", "Class 7", "Class 8", "Class 9",
  "Class 10", "Class 11", "Class 12", "12th Pass Out"
];

export const BOARDS = ["UP Board", "Bihar Board", "CBSE"];
export const MEDIUMS = ["Hindi", "English"];

const schoolSubjectsByClass = {
  junior: ["Hindi", "English", "Mathematics", "Science", "Social Science", "Sanskrit", "Computer Science"],
  secondary: ["Hindi", "English", "Mathematics", "Science", "Social Science", "Sanskrit", "Computer Science"],
  senior: ["Hindi", "English", "Physics", "Chemistry", "Mathematics", "Biology", "Accountancy", "Business Studies", "Economics", "History", "Geography", "Political Science", "Computer Science"],
};

export function getSchoolSubjects(className) {
  if (["Class 6", "Class 7", "Class 8"].includes(className)) return schoolSubjectsByClass.junior;
  if (["Class 9", "Class 10"].includes(className)) return schoolSubjectsByClass.secondary;
  return schoolSubjectsByClass.senior;
}

export const SUBJECTS_BY_COURSE = {
  School: schoolSubjectsByClass.senior,
  JEE: ["Physics", "Chemistry", "Mathematics"],
  "JEE Main": ["Physics", "Chemistry", "Mathematics"],
  "JEE Advanced": ["Physics", "Chemistry", "Mathematics"],
  NEET: ["Physics", "Chemistry", "Biology"],
  NDA: ["Mathematics", "English", "General Knowledge"],
  CUET: ["Hindi", "English", "General Test", "Physics", "Chemistry", "Mathematics", "Biology", "Accountancy", "Business Studies", "Economics", "History", "Geography", "Political Science", "Sociology", "Psychology", "Computer Science", "Legal Studies", "Physical Education"],
  UPSC: ["History", "Geography", "Polity", "Economy", "Science and Technology", "Environment", "Current Affairs", "CSAT", "Ethics", "Essay"],
};

const schoolTypes = {
  Mathematics: ["Chapter Notes", "Formula Sheet", "Theorem & Proofs", "Solved Examples", "Numerical Practice", "Important Questions", "MCQ Practice", "Chapter-wise PYQ", "Practice Worksheet", "Sample Paper", "Revision Sheet"],
  Physics: ["Chapter Notes", "Concept Notes", "Formula Sheet", "Derivations", "Laws & Definitions", "Numerical Practice", "Solved Examples", "Diagrams", "Practical Notes", "Chapter-wise PYQ", "Sample Paper"],
  Chemistry: ["Chapter Notes", "Chemical Reactions", "Equations & Formulae", "Concept Notes", "Numerical Practice", "Solved Examples", "Lab & Practical Notes", "Diagrams", "Important Questions", "Chapter-wise PYQ", "Sample Paper"],
  Biology: ["Chapter Notes", "NCERT Notes", "Labelled Diagrams", "Processes & Cycles", "Definitions", "Important Questions", "MCQ Practice", "Chapter-wise PYQ", "Practical Notes", "Sample Paper"],
  Science: ["Chapter Notes", "Concept Notes", "Definitions", "Diagrams", "Numerical Practice", "Important Questions", "MCQ Practice", "Chapter-wise PYQ", "Practical Notes", "Sample Paper"],
  "Social Science": ["Chapter Notes", "History Timeline", "Geography Maps", "Civics & Polity Notes", "Economics Notes", "Important Dates & Facts", "Map Practice", "Short Answers", "Long Answers", "Chapter-wise PYQ", "Sample Paper"],
  Hindi: ["पाठ सारांश", "कविता भावार्थ", "लेखक एवं कवि परिचय", "शब्दार्थ", "व्याकरण", "अपठित गद्यांश", "पत्र एवं लेखन", "महत्वपूर्ण प्रश्न", "अध्यायवार PYQ", "आदर्श प्रश्नपत्र"],
  "General Hindi": ["पाठ सारांश", "कविता भावार्थ", "लेखक एवं कवि परिचय", "शब्दार्थ", "व्याकरण", "अपठित गद्यांश", "पत्र एवं लेखन", "महत्वपूर्ण प्रश्न", "अध्यायवार PYQ", "आदर्श प्रश्नपत्र"],
  English: ["Chapter Summary", "Poem Explanation", "Word Meanings", "Grammar", "Reading Comprehension", "Writing Skills", "Important Questions", "Chapter-wise PYQ", "Sample Paper"],
  Sanskrit: ["पाठ सारांश", "शब्दार्थ", "अनुवाद अभ्यास", "व्याकरण", "धातु एवं शब्द रूप", "श्लोक अर्थ", "महत्वपूर्ण प्रश्न", "अध्यायवार PYQ"],
  Accountancy: ["Chapter Notes", "Accounting Formats", "Journal & Ledger Practice", "Solved Numericals", "Important Questions", "Case Study Questions", "Chapter-wise PYQ", "Sample Paper"],
  "Business Studies": ["Chapter Notes", "Definitions & Key Terms", "Case Studies", "Important Questions", "Short & Long Answers", "Chapter-wise PYQ", "Sample Paper"],
  Economics: ["Chapter Notes", "Definitions & Concepts", "Diagrams & Graphs", "Numerical Practice", "Case Based Questions", "Important Questions", "Chapter-wise PYQ", "Sample Paper"],
  History: ["Chapter Notes", "Timelines", "Important Events & Dates", "Source Based Questions", "Map Work", "Short & Long Answers", "Chapter-wise PYQ"],
  Geography: ["Chapter Notes", "Maps & Map Practice", "Diagrams", "Definitions", "Case Studies", "Important Questions", "Chapter-wise PYQ"],
  "Political Science": ["Chapter Notes", "Constitutional Articles", "Key Terms & Definitions", "Case Studies", "Important Questions", "Chapter-wise PYQ"],
  "Computer Science": ["Theory Notes", "Programming Concepts", "Programs & Solutions", "Practical Files", "Output Questions", "Important Questions", "Chapter-wise PYQ", "Sample Paper"],
  "Computer Science": ["Theory Notes", "Programming Concepts", "Programs & Solutions", "Practical Files", "Output Questions", "Important Questions", "Chapter-wise PYQ"],
};

const jeeTypes = {
  Physics: ["Concept Notes", "Formula Sheet", "Derivations", "Solved Examples", "Single Correct MCQ", "Multiple Correct MCQ", "Numerical Value Questions", "Match the Column", "Chapter-wise PYQ", "Topic-wise PYQ", "DPP", "Mock Test", "Error Analysis"],
  Chemistry: ["Concept Notes", "Reaction Sheet", "NCERT Line-by-Line Notes", "Formula Sheet", "Named Reactions", "Single Correct MCQ", "Multiple Correct MCQ", "Statement Based Questions", "Match the Column", "Chapter-wise PYQ", "DPP", "Mock Test", "Error Analysis"],
  Mathematics: ["Concept Notes", "Formula Sheet", "Theorem & Results", "Solved Problems", "Single Correct MCQ", "Multiple Correct MCQ", "Integer Type Questions", "Matrix Match", "Paragraph Based Questions", "Chapter-wise PYQ", "DPP", "Mock Test", "Error Analysis"],
};

const jeeAdvancedTypes = {
  Physics: ["Advanced Concept Notes", "Advanced Formula Sheet", "Multi-concept Problems", "Solved Advanced Problems", "Multiple Correct MCQ", "Numerical Answer Type", "Matrix Match", "Paragraph Based Questions", "Chapter-wise PYQ", "Advanced DPP", "Full Length Test", "Error Analysis"],
  Chemistry: ["Advanced Concept Notes", "Advanced Reaction Sheet", "Mechanism & Reagents", "Multi-concept Problems", "Multiple Correct MCQ", "Numerical Answer Type", "Matrix Match", "Paragraph Based Questions", "Chapter-wise PYQ", "Advanced DPP", "Full Length Test", "Error Analysis"],
  Mathematics: ["Advanced Concept Notes", "Advanced Formula Sheet", "Theorem & Results", "Multi-concept Problems", "Multiple Correct MCQ", "Numerical Answer Type", "Matrix Match", "Paragraph Based Questions", "Chapter-wise PYQ", "Advanced DPP", "Full Length Test", "Error Analysis"],
};

const neetTypes = {
  Physics: ["NCERT & Concept Notes", "Formula Sheet", "Solved Numericals", "Physics Numerical Practice", "Single Correct MCQ", "Assertion Reason", "Chapter-wise PYQ", "NEET Practice Set", "Mock Test"],
  Chemistry: ["NCERT Line-by-Line Notes", "Reaction Sheet", "Formula Sheet", "Named Reactions", "Statement Based MCQ", "Assertion Reason", "Chapter-wise PYQ", "NEET Practice Set", "Mock Test"],
  Biology: ["NCERT Line-by-Line Notes", "Important NCERT Lines", "Labelled Diagrams", "Processes & Systems", "Statement Based MCQ", "Match the Column", "Chapter-wise PYQ", "NEET Practice Set", "Mock Test"],
};

const ndaTypes = {
  Mathematics: ["Formula Sheet", "Concept Notes", "Solved Examples", "Numerical Practice", "Topic-wise Practice", "Previous Year Questions", "Sectional Test", "Mock Test"],
  English: ["Grammar Rules", "Vocabulary List", "Synonyms & Antonyms", "Reading Comprehension", "Sentence Improvement", "Error Detection", "Previous Year Questions", "Sectional Test"],
  Physics: ["General Science Notes", "Formula Sheet", "Concept Notes", "Important Facts", "Numerical Practice", "Previous Year Questions", "Practice Set"],
  Chemistry: ["General Science Notes", "Chemical Reactions", "Important Facts", "Formula Sheet", "Previous Year Questions", "Practice Set"],
  "General Science": ["Science Notes", "Important Facts", "Diagrams", "MCQ Practice", "Previous Year Questions", "Practice Set"],
  History: ["History Notes", "Timelines", "Important Events & Dates", "MCQ Practice", "Previous Year Questions", "Practice Set"],
  Geography: ["Geography Notes", "Maps", "Important Facts", "Diagrams", "MCQ Practice", "Previous Year Questions", "Practice Set"],
  "Current Affairs": ["Monthly Current Affairs", "Daily Current Affairs", "Defence Updates", "Important Events", "MCQ Practice", "Practice Set"],
  "General Knowledge": ["General Studies Notes", "History & Geography Notes", "Science & Technology Notes", "Current Affairs", "MCQ Practice", "Previous Year Questions", "Mock Test"],
  Reasoning: ["Reasoning Concepts", "Solved Examples", "Topic-wise Practice", "Previous Year Questions", "Sectional Test"],
};

const cuetTypes = {
  Hindi: ["Language Notes", "व्याकरण", "शब्दावली", "अपठित गद्यांश", "भाषा अभ्यास", "Previous Year Questions", "Mock Test"],
  English: ["Language Notes", "Grammar", "Vocabulary", "Reading Comprehension", "Verbal Ability", "Previous Year Questions", "Mock Test"],
  "General Aptitude Test": ["General Knowledge", "Current Affairs", "Logical Reasoning", "Quantitative Aptitude", "General Test MCQ", "Previous Year Questions", "Mock Test"],
  "General Test": ["General Knowledge", "Current Affairs", "Logical Reasoning", "Quantitative Aptitude", "General Test MCQ", "Previous Year Questions", "Mock Test"],
  Physics: ["Domain Subject Notes", "NCERT Notes", "Formula Sheet", "Concept MCQ", "Assertion Reason", "Chapter-wise PYQ", "Mock Test"],
  Chemistry: ["Domain Subject Notes", "NCERT Notes", "Reaction Sheet", "Formula Sheet", "Concept MCQ", "Chapter-wise PYQ", "Mock Test"],
  Mathematics: ["Domain Subject Notes", "Formula Sheet", "Solved Examples", "MCQ Practice", "Case Based Questions", "Chapter-wise PYQ", "Mock Test"],
  Biology: ["Domain Subject Notes", "NCERT Notes", "Diagrams", "Important NCERT Lines", "Statement Based MCQ", "Chapter-wise PYQ", "Mock Test"],
  Accountancy: ["Domain Subject Notes", "Accounting Formats", "Solved Numericals", "Case Based Questions", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  "Business Studies": ["Domain Subject Notes", "Case Studies", "Definitions & Key Terms", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  Economics: ["Domain Subject Notes", "Diagrams & Graphs", "Numerical Practice", "Case Based Questions", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  History: ["Domain Subject Notes", "Timelines", "Source Based Questions", "Important Events & Dates", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  Geography: ["Domain Subject Notes", "Maps", "Diagrams", "Case Studies", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  "Political Science": ["Domain Subject Notes", "Constitutional Articles", "Key Terms", "Case Based Questions", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  "Computer Science": ["Domain Subject Notes", "Programming Concepts", "Programs & Output", "Practical Work", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  Sociology: ["Domain Subject Notes", "Key Concepts", "Case Studies", "Important Questions", "MCQ Practice", "Previous Year Questions", "Mock Test"],
  Psychology: ["Domain Subject Notes", "Key Concepts", "Case Studies", "Important Questions", "MCQ Practice", "Previous Year Questions", "Mock Test"],
  "Legal Studies": ["Legal Concepts", "Case Laws", "Important Questions", "MCQ Practice", "Previous Year Questions", "Mock Test"],
  "Physical Education": ["Theory Notes", "Sports Rules", "Training Methods", "Diagrams", "Important Questions", "Previous Year Questions", "Mock Test"],
};

const upscTypes = {
  History: ["NCERT Notes", "Standard Book Notes", "Timeline & Facts", "Prelims MCQ", "Mains Answer Writing", "Previous Year Questions"],
  Geography: ["NCERT Notes", "Atlas & Map Work", "Diagrams", "Physical Geography Notes", "Prelims MCQ", "Mains Answer Writing", "Previous Year Questions"],
  Polity: ["Constitutional Articles", "Bare Act Notes", "Landmark Judgements", "Topic-wise Notes", "Prelims MCQ", "Mains Answer Writing", "Previous Year Questions"],
  Economy: ["Economic Survey Notes", "Budget Notes", "Concept Notes", "Data & Charts", "Prelims MCQ", "Mains Answer Writing", "Previous Year Questions"],
  "Science and Technology": ["Current Developments", "Concept Notes", "Government Reports", "Prelims MCQ", "Mains Answer Writing", "Previous Year Questions"],
  Environment: ["Ecology Notes", "Conventions & Acts", "Species & Protected Areas", "Current Affairs", "Prelims MCQ", "Mains Answer Writing"],
  "Current Affairs": ["Daily Current Affairs", "Monthly Current Affairs", "Editorial Analysis", "Government Schemes", "Important Reports & Indices", "Prelims MCQ", "Mains Answer Writing"],
  Ethics: ["Ethics Concepts", "Thinkers & Quotes", "Case Studies", "Mains Answer Writing"],
  Essay: ["Essay Frameworks", "Essay Examples", "Quotes & Facts", "Essay Practice"],
  CSAT: ["Comprehension Practice", "Logical Reasoning", "Analytical Ability", "Basic Numeracy", "Data Interpretation", "Previous Year Questions", "Mock Test"],
};

const COURSE_TYPES = {
  School: schoolTypes,
  JEE: jeeTypes,
  "JEE Main": jeeTypes,
  "JEE Advanced": jeeAdvancedTypes,
  NEET: neetTypes,
  NDA: ndaTypes,
  CUET: cuetTypes,
  UPSC: upscTypes,
};

const COURSE_DEFAULT_TYPES = {
  School: ["Chapter Notes", "Short Notes", "Important Questions", "MCQ Practice", "Chapter-wise PYQ", "Practice Worksheet", "Sample Paper"],
  JEE: ["Concept Notes", "Formula Sheet", "Solved Examples", "Numerical Practice", "Chapter-wise PYQ", "DPP", "Mock Test"],
  "JEE Main": ["Concept Notes", "Formula Sheet", "Solved Examples", "Numerical Practice", "Chapter-wise PYQ", "DPP", "Mock Test"],
  "JEE Advanced": ["Advanced Concept Notes", "Advanced Formula Sheet", "Solved Advanced Problems", "Numerical Answer Type", "Matrix Match", "Advanced DPP", "Full Length Test"],
  NEET: ["NCERT Notes", "NCERT Line-by-Line Notes", "Important NCERT Lines", "Diagrams", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  NDA: ["Subject Notes", "Formula Sheet", "Vocabulary", "Current Affairs", "MCQ Practice", "Previous Year Questions", "Mock Test"],
  CUET: ["Domain Subject Notes", "Language Notes", "General Test Notes", "MCQ Practice", "Chapter-wise PYQ", "Mock Test"],
  UPSC: ["NCERT Notes", "Standard Book Notes", "Current Affairs", "Prelims MCQ", "Mains Answer Writing", "Previous Year Questions", "Mock Test"],
};

// Compact, shared material-type catalog. Keep this list consistent across upload,
// owner filters and the student panel; only show formats useful for the selected subject.
export const UNIVERSAL_MATERIAL_TYPES = [
  "Complete Chapter Notes",
  "Mind Map",
  "Definition Sheet",
  "Formula Sheet",
  "Practice Sheet",
  "Question Paper",
  "Flowchart",
  "Quick Revision",
  "Important Questions",
  "PYQ",
  "Solved Examples",
  "Mock Test",
];

const QUANTITATIVE_SUBJECTS = new Set([
  "Mathematics", "Physics", "Chemistry", "Accountancy", "Economics",
  "General Test", "CSAT", "Reasoning", "Quantitative Aptitude"
]);
const FLOWCHART_SUBJECTS = new Set([
  "Biology", "Science", "Chemistry", "Geography", "History",
  "Political Science", "Polity", "Environment", "Computer Science",
  "Business Studies", "Economics"
]);
const DEFINITION_SUBJECTS = new Set([
  "Hindi", "English", "Sanskrit", "Biology", "Science", "Chemistry",
  "Physics", "History", "Geography", "Political Science", "Polity",
  "Business Studies", "Economics", "Accountancy", "Computer Science",
  "Sociology", "Psychology", "Legal Studies", "General Knowledge",
  "General Science", "Environment", "Ethics"
]);

export function getMaterialTypesFor(course, subject) {
  const subjectKey = String(subject || "").trim();
  const quantitative = QUANTITATIVE_SUBJECTS.has(subjectKey);
  const theoryDefinitions = DEFINITION_SUBJECTS.has(subjectKey);
  const flowchart = FLOWCHART_SUBJECTS.has(subjectKey);
  const isUpsc = course === "UPSC";
  const types = [
    "Complete Chapter Notes",
    "Mind Map",
    ...(theoryDefinitions ? ["Definition Sheet"] : []),
    ...(quantitative ? ["Formula Sheet"] : []),
    "Practice Sheet",
    "Question Paper",
    ...(flowchart ? ["Flowchart"] : []),
    "Quick Revision",
    "Important Questions",
    "PYQ",
    ...(quantitative ? ["Solved Examples"] : []),
    "Mock Test",
  ];
  // UPSC also uses answer-writing as a core practice format; keep it concise.
  if (isUpsc) types.splice(types.indexOf("Practice Sheet") + 1, 0, "Answer Writing Practice");
  return [...new Set(types)];
}

export function getSubjectsForCourse(course, className) {
  if (course === "School") return getSchoolSubjects(className);
  return SUBJECTS_BY_COURSE[course] || [];
}

export function profileCourseForExam(exam) {
  const key = String(exam || "").replace(" Preparation", "").trim();
  const labels = { JEE: "JEE Preparation", "JEE Main": "JEE Preparation", "JEE Advanced": "JEE Preparation", NEET: "NEET Preparation", NDA: "NDA Preparation", CUET: "CUET Preparation", UPSC: "UPSC" };
  return labels[key] || key;
}
