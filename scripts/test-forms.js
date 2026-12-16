const fs = require('fs');

console.log('=== RUNNING AUTOMATED AUDIT: AKSHAR YOGA KENDRAA | BHARAT YOGA KRANTI (CONTENT-ONLY VERSION) ===\n');

const html = fs.readFileSync('index.html', 'utf8');
const applyHtml = fs.readFileSync('apply.html', 'utf8');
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

// 1. Required Doc 1 Landing Page Content
const requiredLandingPhrases = [
  'AKSHAR YOGA KENDRAA',
  'Leading Yoga Institution',
  'Yoga Certification Board, Ministry of AYUSH, Government of India',
  'BHARAT YOGA KRANTI',
  '100% Fully Funded',
  'Akshar Yoga Teacher Training Programme',
  '200-Hour TTC',
  'For those needing financial support',
  'Himalayan Siddhaa Akshar',
  'Founder',
  'Apply for Scholarship',
  '15 January &amp; 15 March 2027',
  'OUR INSTITUTION',
  'A global journey of',
  '50,000+',
  '2 Crore+',
  '80+',
  'Guinness World Records',
  'Building a nation of Yoga teachers',
  '1,00,000',
  '10,00,000',
  'Vision to develop one million Yoga teachers by 2030',
  'YOUR EDUCATION',
  'Everything you need to begin',
  'What the scholarship covers',
  'What you will learn',
  'No application fees. No registration fees. No programme charges.',
  'UPCOMING BATCHES',
  'Begin your journey in 2027',
  '15 January 2027',
  'First online batch',
  '15 March 2027',
  'Second online batch',
  'Batch timings',
  '7 AM - 9 AM',
  '7 PM - 9 PM',
  'ADMISSION',
  'Scholarship selection process',
  'Submit your scholarship application.',
  'Application review and verification.',
  'Admission confirmation and orientation.',
  'Learn. Grow. Teach.',
  'Applications are subject to scholarship selection.',
  'Preview only',
  'Building a Nation of Yoga Teachers'
];

requiredLandingPhrases.forEach(phrase => {
  assert(html.includes(phrase), `index.html includes Doc 1 phrase: "${phrase}"`);
});

// 2. Required Doc 2 Application Form Content (both modal in index.html & standalone apply.html)
const requiredFormPhrases = [
  '01 Personal details',
  '02 Background',
  '03 Declaration',
  'Scholarship application',
  'Please enter your personal information.',
  'Full name *',
  'As per government ID',
  'Date of birth *',
  'Gender *',
  'Prefer not to say',
  'Mobile number *',
  'WhatsApp number',
  'pattern="[0-9]{10}"',
  'maxlength="10"',
  'Email address *',
  'State *',
  'City / District *',
  'PIN code',
  'CONTINUE APPLICATION',
  'Educational &amp; financial background',
  'Highest educational qualification *',
  '10th Standard',
  '12th Standard',
  'Diploma',
  'Graduate',
  'Postgraduate',
  'Current occupation *',
  'Homemaker',
  'Currently unemployed',
  'Annual family income *',
  'Below &#8377;1 lakh',
  'Above &#8377;7 lakh',
  'Previous Yoga experience *',
  'Regular practitioner',
  'Why would you like to apply for this scholarship? *',
  'Why would you like to become a Yoga teacher? *',
  'Batch selection &amp; declaration',
  'Preferred batch *',
  'Preferred time slot *',
  '7 AM - 9 AM',
  '7 PM - 9 PM',
  'I confirm that the information provided is accurate.',
  'I commit to completing the entire 200-hour programme.',
  'I agree to maintain discipline, attendance and professional conduct.',
  'I understand that admission is subject to scholarship selection.',
  'I consent to application-related communication.',
  'SUBMIT APPLICATION',
  'Namaste!',
  'APPLICATION JOURNEY COMPLETED',
  'Thank you for taking the time to complete your application for the Akshar Yoga Teacher Training Programme.',
  'Your interest in learning and sharing the wisdom of Yoga is sincerely appreciated.',
  'Once your application has been successfully submitted, the application reference number will be displayed here for future communication.',
  'We look forward to accompanying you on this meaningful journey of learning, growth and self-discovery.',
  'With warm regards,',
  'Sarvamangala',
  'Team Akshar Yoga Kendraa',
  'START AGAIN',
  'No application fees. No registration fees. No hidden charges.'
];

requiredFormPhrases.forEach(phrase => {
  assert(html.includes(phrase), `index.html modal form includes Doc 2 phrase: "${phrase}"`);
  assert(applyHtml.includes(phrase), `apply.html includes Doc 2 phrase: "${phrase}"`);
});

// 3. Strict Content-Only Enforcement: Zero legacy / out-of-doc content
const forbiddenLegacyTerms = [
  '45-Day',
  '45 Days',
  '6:00 AM',
  '6:00 PM',
  '120 Hours',
  '60 Hours',
  '8971700394',
  '89717 00394',
  'info@aksharyoga.com',
  'Aadhaar',
  'BPL Card',
  'Master Anand',
  'Acharya Meera',
  'Acharya Priya',
  'Dr. Satya',
  '85% live attendance',
  '18 to 45',
  'criminal record',
  'localStorage',
  'wa.me'
];

forbiddenLegacyTerms.forEach(term => {
  assert(
    !html.includes(term) && !applyHtml.includes(term) && !js.includes(term),
    `Zero out-of-doc term "${term}" across index.html, apply.html, and app.js`
  );
});

// 4. CSS class integrity across both index.html and apply.html
const usedClasses = new Set();
for (const doc of [html, applyHtml]) {
  for (const m of doc.matchAll(/class="([^"]+)"/g)) {
    m[1].split(/\s+/).filter(Boolean).forEach(c => usedClasses.add(c));
  }
}
const definedCssClasses = new Set();
for (const m of css.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g)) {
  definedCssClasses.add(m[1]);
}
const jsActionOnlyClasses = new Set(['trigger-apply-modal', 'mobile-nav-item']);
const unstyledClasses = [...usedClasses].filter(c => !definedCssClasses.has(c) && !jsActionOnlyClasses.has(c));
assert(unstyledClasses.length === 0, `Zero unstyled HTML classes (${unstyledClasses.length} missing: ${unstyledClasses.join(', ')})`);

// 5. JSON-LD, schema.json, and image asset checks
let schemaValid = false;
try {
  JSON.parse(fs.readFileSync('schema.json', 'utf8'));
  schemaValid = true;
} catch {
  schemaValid = false;
}
assert(schemaValid, 'schema.json parses cleanly');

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

const imgMatches = [...html.matchAll(/src="(images\/[^"]+)"/g), ...applyHtml.matchAll(/src="(images\/[^"]+)"/g)].map(m => m[1]);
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
