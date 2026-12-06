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
  'app-aadhaar-front',
  'app-aadhaar-back',
  'income-doc-bpl',
  'income-doc-self',
  'app-income-doc',
  'app-video-upload',
  'app-decl-health',
  'app-decl-background',
  'app-decl-income',
  'app-commitment'
];
requiredAppInputs.forEach(id => {
  assert(html.includes(`id="${id}"`), `Scholarship application input #${id} exists in HTML`);
});

// 3. Removed legacy form fields & 2 IST Batch options
assert(!html.includes('Select Scholarship Category') && !html.includes('name="scholarship-track"'), 'Scholarship Category selector removed from form');
assert(!html.includes('id="app-motivation"'), 'Redundant written motivation questionnaire removed from Step 3');
assert(html.includes('value="Early Morning (6:00 AM IST)"') && html.includes('value="Evening (6:00 PM IST)"') && !html.includes('9:00 AM IST') && !html.includes('9:00 PM IST'), 'Preferred batch limited strictly to Early Morning 6:00 AM IST and Evening 6:00 PM IST');

// 4. Online 45-Day Free 200h TTC Core Content Assertions
assert(html.includes('45 Days') || html.includes('45-Day'), 'HTML highlights 45-Day program duration');
assert(html.includes('200-Hour') || html.includes('200 Hours'), 'HTML highlights 200-Hour TTC accreditation');
assert(html.includes('Course Completion Certificate'), 'HTML includes 200-Hour Certification disclosure');
assert(html.includes('Ministry of AYUSH'), 'HTML highlights Ministry of AYUSH recognition/certification');
assert(html.includes('42 Guinness World Records'), 'HTML highlights 42 Guinness World Records');
assert(!html.includes('&mdash;') && !html.includes('—') && !html.includes('&ndash;') && !html.includes('–'), 'Zero unwanted em-dash/en-dash characters in HTML');
assert(html.includes('6:00 AM IST') && html.includes('6:00 PM IST'), 'HTML includes Early Morning 6:00 AM & Evening 6:00 PM IST batches');
assert(html.includes('Indian Residents') && !html.includes('80+ countries') && !html.includes('US +1'), 'Audience focused strictly on Indian applicants (+91)');
assert(html.includes('Eligibility Criteria') && html.includes('8 Steps From Application to 200-Hour Certification') && !html.includes('12 Steps'), 'HTML includes eligibility & 8-step selection journey');
assert(!html.includes('curriculum-cards-grid') && !html.includes('curriculum-card-arrow'), '6 redundant curriculum photo cards and non-navigational card arrows removed');
assert(html.includes('BPL Card') && html.includes('Self-Attested Income Certificate'), 'HTML includes BPL Card and Self-Attested Income Certificate options');
assert(html.includes('7 Lakhs') && !html.includes('3,00,000') && !js.includes('3,00,000'), 'Income cap updated consistently to less than 7 Lakhs/annum');
assert(html.includes('Answer 3 Questions') && html.includes('Aadhaar Front Side') && html.includes('Aadhaar Back Side'), 'HTML includes 3-question video upload and Aadhaar Front/Back uploads');
assert(html.includes('No Health Issues') && html.includes('No Criminal Record') && html.includes('18 to 45 Years') && html.includes('Must Be an Indian Citizen') && !html.includes('No Prior Scholarship Attended With Us'), 'HTML includes 5 read-only eligibility conditions (Income <7L, No Criminal Record, No Health Issues, Age 18-45, Indian Citizen)');
assert(html.includes('id="eligibility-criteria-cards"') && html.includes('id="btn-elig-proceed-apply"') && !html.includes('data-elig-choice'), 'Read-only 2x2 Eligibility Criteria cards exist in #modal-admissions');
assert(html.includes('min="18" max="45"'), 'Application age input enforces min 18 and max 45');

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
assert(js.includes('buildApplicationFormData') && js.includes('bindUploadField'), 'File upload preview and FormData builder present in app.js');
assert(js.includes('ageNum < 18 || ageNum > 45'), 'Age 18 to 45 validation enforced in app.js');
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
