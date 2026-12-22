const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || process.argv[2] || 3001;
const ROOT_DIR = path.join(__dirname, '..');

// Load local .env if present (for local Zoho CRM testing)
const envPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim();
        if (!process.env[key]) process.env[key] = val;
      }
    });
}

const submitScholarshipHandler = require('../api/scholarship/submit');
const countScholarshipHandler = require('../api/scholarship/count');
const configScholarshipHandler = require('../api/scholarship/config');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function attachVercelResponseHelpers(res) {
  res.status = code => {
    res.statusCode = code;
    return res;
  };
  res.json = obj => {
    if (!res.headersSent) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

const server = http.createServer((req, res) => {
  const reqPath = decodeURI(req.url.split('?')[0]);

  if (reqPath === '/api/scholarship/config') {
    attachVercelResponseHelpers(res);
    Promise.resolve(configScholarshipHandler(req, res)).catch(err => {
      res.status(500).json({ ok: false, error: err.message });
    });
    return;
  }

  if (reqPath === '/api/scholarship/count') {
    attachVercelResponseHelpers(res);
    Promise.resolve(countScholarshipHandler(req, res)).catch(err => {
      res.status(500).json({ ok: false, error: err.message });
    });
    return;
  }

  if (reqPath === '/api/scholarship/submit') {
    let rawBody = '';
    req.on('data', chunk => {
      rawBody += chunk;
    });
    req.on('end', async () => {
      req.body = rawBody;
      attachVercelResponseHelpers(res);
      try {
        await submitScholarshipHandler(req, res);
      } catch (err) {
        res.status(500).json({ ok: false, error: err.message });
      }
    });
    return;
  }

  let fileRelPath = reqPath;
  if (fileRelPath === '/' || fileRelPath === '') {
    fileRelPath = '/index.html';
  }

  const filePath = path.join(ROOT_DIR, fileRelPath);

  // Security: prevent directory traversal
  if (!filePath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stats.size,
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(
    `Akshar Yoga Kendraa | Bharat Yoga Kranti server running at http://localhost:${PORT}`
  );
});
