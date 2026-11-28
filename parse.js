const fs = require('fs');
const content1 = fs.readFileSync('src/components/employees/EmployeeReportModal.tsx', 'utf8');
const content2 = fs.readFileSync('src/components/employees/EmployeesFullReportModal.tsx', 'utf8');

console.log("Individual Report matches:");
const divs1 = content1.match(/<div[^>]*>/g);
// This is not a real DOM parser, but let's just count manually.
