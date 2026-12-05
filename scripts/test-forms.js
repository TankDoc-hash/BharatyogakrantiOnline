const fs = require('fs');

console.log('=== RUNNING AUTOMATED AUDIT: FREE 45-DAY ONLINE 200H TTC SCHOLARSHIP ===\n');

const html = fs.readFileSync('index.html', 'utf8');
const js = fs.readFileSync('app.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');

const errors = [];
const passes = [];

function assert(condition, message) {
  if (condition) {
    passes.push('PASS: ' + message);
  } else {
    errors.push('FAIL: ' + message);
  }
}

// 1. Modals
assert(html.includes('id="modal-application"'), 'Modal #modal-application exists');
assert(html.includes('id="modal-admissions"'), 'Modal #modal-admissions exists');
assert(html.includes('id="modal-curriculum"'), 'Modal #modal-curriculum exists');

// 2. Forms & Scholarship Inputs
assert(html.includes('id="application-wizard-form"'), 'Form #application-wizard-form exists');
assert(html.includes('id="admissions-callback-form"'), 'Form #admissions-callback-form exists');

const requiredAppInputs = [
  'app-name',
  'app-email',
  'app-phone-code',
  'app-phone',
  'app-age',
  'app-education',
  'app-country',
  'app-batch',
  'app-income',
  'app-experience',
  'app-motivation',
  'app-commitment'
];
requiredAppInputs.forEach(id => {
  assert(html.includes(`id="${id}"`), `Scholarship application input #${id} exists in HTML`);
});

// 3. Scholarship Tracks
['need-based', 'merit-service', 'full-time-educator', 'help-choose'].forEach(track => {
  assert(html.includes(`value="${track}"`), `Scholarship track option "${track}" exists`);
});

// 4. Online 45-Day Free 200h TTC Core Content Assertions
assert(html.includes('45 Days') || html.includes('45-Day'), 'HTML highlights 45-Day program duration');
assert(html.includes('200-Hour') || html.includes('200 Hours'), 'HTML highlights 200-Hour TTC accreditation');
assert(html.includes('Course Completion Certificate'), 'HTML includes 200-Hour Certification disclosure');
assert(html.includes('Ministry of AYUSH'), 'HTML highlights Ministry of AYUSH recognition/certification');
assert(html.includes('42 Guinness World Records'), 'HTML highlights 42 Guinness World Records');
assert(!html.includes('&mdash;') && !html.includes('—') && !html.includes('&ndash;') && !html.includes('–'), 'Zero unwanted em-dash/en-dash characters in HTML');
assert(html.includes('6:00 AM IST') && html.includes('9:00 PM IST'), 'HTML includes 6 daily IST batches');
assert(html.includes('Indian Residents') && !html.includes('80+ countries') && !html.includes('US +1'), 'Audience focused strictly on Indian applicants (+91)');
assert(html.includes('Eligibility Criteria') && html.includes('12 Steps'), 'HTML includes eligibility & 12-step selection journey');

// 5. Ensure zero offline residential / paid fee leftovers remain in rendered HTML/JS
const forbiddenTerms = ['CSE Residences', 'Purantha', '1.75L', '3.5L', '5 Lakh', '₹5L', 'Ayurveda showers'];
forbiddenTerms.forEach(term => {
  assert(!html.includes(term) && !js.includes(term), `Zero forbidden offline/paid term "${term}" in HTML/JS`);
});

// 6. Curriculum modal CTA button
const curriculumBtnMatch = html.match(/<div[^>]*id=["']modal-curriculum["'][\s\S]*?class=["'][^"']*trigger-apply-modal[^"']*["']/);
assert(curriculumBtnMatch !== null, 'Curriculum modal contains .trigger-apply-modal button');

// 7. JS logic checks
assert(js.includes("document.querySelectorAll('.modal-backdrop.open').forEach"), 'openModal closes already-open modals first');
assert(js.includes('10-digit Indian WhatsApp / mobile number'), 'India 10-digit mobile number validation present in app.js');
assert(js.includes('window.location.href = waUrl'), 'Auto-redirect to WhatsApp on submission implemented');
assert(js.includes('Redirecting you to WhatsApp in'), 'Live countdown notice displayed');
assert(js.includes('validateEmail'), 'Email format validator present in app.js');
assert(!js.includes('alert('), 'No blocking browser alert() calls in app.js');
assert(js.includes("localStorage.setItem('ay_applications'"), 'Application submissions persist to localStorage');

// 8. CSS class integrity & responsive additions present
assert(css.includes('.hero-scholarship-strip') && css.includes('.batches-hygge-grid'), 'Online scholarship CSS rules present in styles.css');

const usedClasses = new Set();
for (const m of html.matchAll(/class="([^"]+)"/g)) {
  m[1].split(/\s+/).filter(Boolean).forEach(c => usedClasses.add(c));
}
const definedCssClasses = new Set();
for (const m of css.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g)) {
  definedCssClasses.add(m[1]);
}
const jsActionOnlyClasses = new Set(['trigger-apply-modal', 'trigger-admissions-modal', 'trigger-curriculum-modal', 'mobile-nav-item']);
const unstyledClasses = [...usedClasses].filter(c => !definedCssClasses.has(c) && !jsActionOnlyClasses.has(c));
assert(unstyledClasses.length === 0, `Zero unstyled HTML classes (${unstyledClasses.length} missing: ${unstyledClasses.join(', ')})`);

// 9. Schema JSON, inline JSON-LD, and local image assets validation
let schemaValid = false;
try {
  JSON.parse(fs.readFileSync('schema.json', 'utf8'));
  schemaValid = true;
} catch {
  schemaValid = false;
}
assert(schemaValid, 'schema.json parses as valid JSON');

let inlineLdValid = false;
const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
if (ldMatch) {
  try {
    JSON.parse(ldMatch[1]);
    inlineLdValid = true;
  } catch {
    inlineLdValid = false;
  }
}
assert(inlineLdValid, 'Inline JSON-LD in index.html parses cleanly');

const imgMatches = [...html.matchAll(/src="(images\/[^"]+)"/g)].map(m => m[1]);
const missingImgs = imgMatches.filter(p => !fs.existsSync(p));
assert(imgMatches.length > 0 && missingImgs.length === 0, `All ${imgMatches.length} image asset references exist on disk`);

console.log('RESULTS:');
passes.forEach(p => console.log(p));
if (errors.length > 0) {
  console.error('\nERRORS FOUND:');
  errors.forEach(e => console.error(e));
  process.exit(1);
} else {
  console.log(`\n>>> ALL ${passes.length} AUTOMATED CHECKS PASSED! <<<`);
}
