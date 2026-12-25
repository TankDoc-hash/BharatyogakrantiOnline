/**
 * Akshar Yoga Kendraa | Bharat Yoga Kranti
 * Navigation, Modal, Multi-Step Scholarship Application (Google Sheets + Drive) & Scroll Animations
 */

(function () {
  'use strict';

  function trackEvent(eventName, params) {
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, params || {});
    } else {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: eventName }, params || {}));
    }
  }

  /* ========================================================================
     1. HEADER, MOBILE DRAWER, SMOOTH SCROLL & STICKY BAR
     ======================================================================== */
  function initNavigationAndScroll() {
    const header = document.getElementById('site-header');
    const mobileToggle = document.getElementById('btn-mobile-nav-toggle');
    const mobileClose = document.getElementById('btn-mobile-nav-close');
    const mobileBackdrop = document.getElementById('mobile-nav-backdrop');
    const mobileLinks = document.querySelectorAll('.mobile-nav-item');
    const stickyBar = document.getElementById('sticky-mobile-bar');
    const progressBar = document.getElementById('scroll-progress-bar');

    function closeMobileNav() {
      if (!mobileBackdrop) return;
      mobileBackdrop.classList.remove('open');
      mobileBackdrop.setAttribute('aria-hidden', 'true');
      mobileToggle?.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }

    function openMobileNav() {
      if (!mobileBackdrop) return;
      mobileBackdrop.classList.add('open');
      mobileBackdrop.setAttribute('aria-hidden', 'false');
      mobileToggle?.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    }

    mobileToggle?.addEventListener('click', openMobileNav);
    mobileClose?.addEventListener('click', closeMobileNav);
    mobileBackdrop?.addEventListener('click', e => {
      if (e.target === mobileBackdrop) closeMobileNav();
    });
    mobileLinks.forEach(link => link.addEventListener('click', closeMobileNav));

    window.addEventListener('scroll', () => {
      const scrollY = window.scrollY;

      if (header) {
        header.classList.toggle('scrolled', scrollY > 40);
      }

      if (stickyBar) {
        stickyBar.classList.toggle('visible', scrollY > 450);
      }

      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0 && progressBar) {
        const pct = Math.min(100, Math.max(0, (scrollY / docHeight) * 100));
        progressBar.style.width = pct.toFixed(1) + '%';
      }

      updateActiveNavLink();
    }, { passive: true });

    const navAnchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"], .mobile-nav-links a[href^="#"]'));
    const navSectionIds = [...new Set(navAnchors.map(a => a.getAttribute('href').slice(1)))];
    const navSections = navSectionIds.map(id => document.getElementById(id)).filter(Boolean);

    function updateActiveNavLink() {
      if (!navSections.length) return;
      const scrollMarker = window.scrollY + 140;
      let activeId = '';
      for (const sec of navSections) {
        if (sec.offsetTop <= scrollMarker) {
          activeId = sec.id;
        }
      }
      navAnchors.forEach(a => {
        const isMatch = activeId && a.getAttribute('href') === '#' + activeId;
        a.classList.toggle('active', Boolean(isMatch));
      });
    }
    updateActiveNavLink();

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        const targetId = this.getAttribute('href');
        if (targetId && targetId.length > 1) {
          const targetEl = document.querySelector(targetId);
          if (targetEl) {
            e.preventDefault();
            const headerOffset = (header ? header.offsetHeight : 82) + 6;
            const elementPosition = targetEl.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

            window.scrollTo({
              top: offsetPosition,
              behavior: 'smooth'
            });
          }
        }
      });
    });
  }

  /* ========================================================================
     2. SCHOLARSHIP APPLICATION WIZARD (Works in Modal & Standalone apply.html)
        Details -> one compressed video -> income proof + Aadhaar.
        Everything is saved to Google Sheets + Google Drive through the
        Google Apps Script web app (google-apps-script/Code.gs), which also
        generates the sequential Unique ID (AYK-BYK-OS2007-00001, ...).
     ======================================================================== */
  const wizardControllers = new WeakMap();

  const MB = 1024 * 1024;
  const UPLOAD_LIMITS = {
    minVideoSeconds: 60, // applicants are asked for 60-90 seconds
    maxVideoSeconds: 90,
    videoGraceSeconds: 5, // do not refuse a video that is only just outside
    maxVideoBytes: 25 * MB, // Apps Script per-file cap (see Code.gs MAX_FILE_BYTES)
    maxDocumentBytes: 10 * MB,
    maxSourceVideoBytes: 1024 * MB, // refuse absurdly large originals before decoding
  };
  const VIDEO_TARGET_LONG_SIDE = 640; // ~480p
  const VIDEO_BITRATE = 500000; // 500 kbps video (90 s ≈ 6 MB)
  const AUDIO_BITRATE = 64000; // 64 kbps audio
  const IMAGE_MAX_SIDE = 1800;
  const IMAGE_QUALITY = 0.82;

  const FILE_LABELS = {
    videoAnswer: 'Video answer',
    incomeCertificate: 'Income proof', // certificate, BPL/ration card, ITR or Gazetted Officer letter
    aadhaarFront: 'Aadhaar front',
    aadhaarBack: 'Aadhaar back',
  };

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < MB) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / MB).toFixed(1) + ' MB';
  }

  function uploadError(message) {
    const err = new Error(message);
    err.userMessage = message;
    return err;
  }

  function extensionForMime(mime) {
    const m = String(mime || '').toLowerCase();
    if (m.includes('mp4')) return 'mp4';
    if (m.includes('webm')) return 'webm';
    if (m.includes('quicktime')) return 'mov';
    if (m.includes('pdf')) return 'pdf';
    if (m.includes('png')) return 'png';
    if (m.includes('webp')) return 'webp';
    return 'jpg';
  }

  function pickRecorderMimeType() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    const candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4',
    ];
    return candidates.find(type => MediaRecorder.isTypeSupported(type)) || '';
  }

  function canCompressVideo() {
    return (
      typeof MediaRecorder !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function' &&
      typeof (window.AudioContext || window.webkitAudioContext) === 'function' &&
      Boolean(pickRecorderMimeType())
    );
  }

  /** Message for a video outside 60-90 seconds, or '' when it is fine or its length is unknown (0). */
  function videoLengthProblem(seconds) {
    const { minVideoSeconds, maxVideoSeconds, videoGraceSeconds } = UPLOAD_LIMITS;
    if (!seconds) return '';
    if (seconds >= minVideoSeconds - videoGraceSeconds && seconds <= maxVideoSeconds + videoGraceSeconds) return '';
    const total = Math.round(seconds);
    const length = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
    return `This video is ${length} long. Please choose or record a video of ${minVideoSeconds} to ${maxVideoSeconds} seconds.`;
  }

  function loadVideoMetadata(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const video = document.createElement('video');
      video.preload = 'auto';
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      const timer = setTimeout(() => {
        cleanup();
        reject(uploadError('This video could not be opened. Please try another video (MP4 works best).'));
      }, 20000);
      function cleanup() {
        clearTimeout(timer);
        video.onloadedmetadata = null;
        video.onerror = null;
      }
      video.onloadedmetadata = () => {
        cleanup();
        resolve({ video, url });
      };
      video.onerror = () => {
        cleanup();
        URL.revokeObjectURL(url);
        reject(uploadError('This video format could not be opened on this device. Please try another video (MP4 works best).'));
      };
      video.src = url;
    });
  }

  /**
   * Re-encodes a video in the browser at ~480p / 600 kbps so it uploads quickly
   * and takes little Drive space. Runs in real time (a 90-second video takes
   * about 90 seconds). Falls back to the original file when the browser cannot
   * compress and the original is already small enough.
   */
  async function compressVideo(file, { onProgress, onNeedsTap, isCancelled }) {
    if (file.size > UPLOAD_LIMITS.maxSourceVideoBytes) {
      throw uploadError('This video file is too large. Please record a video of 60 to 90 seconds.');
    }

    const { video, url } = await loadVideoMetadata(file);
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const longest = UPLOAD_LIMITS.maxVideoSeconds + UPLOAD_LIMITS.videoGraceSeconds;
    const lengthProblem = videoLengthProblem(duration);
    if (lengthProblem) {
      URL.revokeObjectURL(url);
      throw uploadError(lengthProblem);
    }

    function useOriginalOrFail(reason) {
      URL.revokeObjectURL(url);
      if (file.size <= UPLOAD_LIMITS.maxVideoBytes) {
        return { blob: file, mimeType: file.type || 'video/mp4', compressed: false };
      }
      throw uploadError(reason || 'This video is too large to upload from this browser. Please record a shorter video, or open this page in Google Chrome.');
    }

    if (!canCompressVideo() || !video.videoWidth || !video.videoHeight) {
      return useOriginalOrFail();
    }

    const scale = Math.min(1, VIDEO_TARGET_LONG_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
    const height = Math.max(2, Math.round((video.videoHeight * scale) / 2) * 2);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(25);

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    let audioCtx;
    try {
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest); // routed only into the recording, not the speakers
      dest.stream.getAudioTracks().forEach(track => stream.addTrack(track));
    } catch (_err) {
      stream.getTracks().forEach(t => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
      return useOriginalOrFail();
    }

    const mimeType = pickRecorderMimeType();
    let recorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: VIDEO_BITRATE,
        audioBitsPerSecond: AUDIO_BITRATE,
      });
    } catch (_err) {
      stream.getTracks().forEach(t => t.stop());
      audioCtx.close().catch(() => {});
      return useOriginalOrFail();
    }

    const chunks = [];
    recorder.ondataavailable = e => {
      if (e.data && e.data.size) chunks.push(e.data);
    };

    const useFrameCallback = typeof video.requestVideoFrameCallback === 'function';
    let drawing = true;
    function drawFrame() {
      if (!drawing) return;
      try {
        ctx.drawImage(video, 0, 0, width, height);
      } catch (_err) {
        // frame not ready yet
      }
      if (useFrameCallback) video.requestVideoFrameCallback(drawFrame);
      else requestAnimationFrame(drawFrame);
    }

    function cleanupAll() {
      drawing = false;
      try { video.pause(); } catch (_err) { /* ignore */ }
      stream.getTracks().forEach(t => t.stop());
      audioCtx.close().catch(() => {});
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      try { video.load(); } catch (_err) { /* ignore */ }
    }

    // Start playback (needs a tap on some phones, e.g. iPhone Safari)
    async function startPlayback() {
      try {
        await audioCtx.resume();
        await video.play();
      } catch (err) {
        if (err && err.name === 'NotAllowedError' && typeof onNeedsTap === 'function') {
          await new Promise((resolve, reject) => {
            onNeedsTap(() => {
              // called synchronously from the tap so the browser allows playback
              audioCtx.resume();
              video.play().then(resolve, reject);
            });
          });
          return;
        }
        throw err;
      }
    }

    // Draw the first frame before recording starts so the video never begins black
    ctx.drawImage(video, 0, 0, width, height);
    const done = new Promise((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = e => reject(e.error || new Error('Recorder error'));
    });

    try {
      await startPlayback();
    } catch (_err) {
      cleanupAll();
      return useOriginalOrFail('This video could not be prepared on this device. Please try another video, or open this page in Google Chrome.');
    }

    recorder.start(1000);
    drawFrame();

    let lastTime = -1;
    let lastMove = Date.now();
    await new Promise((resolve, reject) => {
      const tick = setInterval(() => {
        if (isCancelled && isCancelled()) {
          clearInterval(tick);
          reject(uploadError('cancelled'));
          return;
        }
        const t = video.currentTime;
        if (t !== lastTime) {
          lastTime = t;
          lastMove = Date.now();
        }
        if (duration && onProgress) onProgress(Math.min(0.99, t / duration));
        const reachedEnd = video.ended || (duration && t >= duration - 0.05);
        // Some recordings do not state their length, so it is only known while playing
        let problem = '';
        if (!duration && t > longest) problem = 'This video is longer than 90 seconds. Please choose or record a video of 60 to 90 seconds.';
        else if (!duration && reachedEnd) problem = videoLengthProblem(t);
        if (problem) {
          clearInterval(tick);
          reject(uploadError(problem));
          return;
        }
        if (reachedEnd) {
          clearInterval(tick);
          resolve();
          return;
        }
        if (video.paused && !video.ended) {
          video.play().catch(() => {});
        }
        if (Date.now() - lastMove > 20000) {
          clearInterval(tick);
          reject(uploadError('Preparing this video stopped. Please keep this page open and try selecting the video again.'));
        }
      }, 250);
    }).catch(err => {
      if (recorder.state !== 'inactive') recorder.stop();
      cleanupAll();
      throw err;
    });

    drawing = false;
    if (recorder.state !== 'inactive') recorder.stop();
    await done;
    cleanupAll();

    const baseType = mimeType.split(';')[0];
    const blob = new Blob(chunks, { type: baseType });
    if (!blob.size) {
      return useOriginalOrFail();
    }
    // Keep whichever is smaller (a small original may already be efficient)
    if (blob.size >= file.size && file.size <= UPLOAD_LIMITS.maxVideoBytes) {
      return { blob: file, mimeType: file.type || baseType, compressed: false };
    }
    if (blob.size > UPLOAD_LIMITS.maxVideoBytes) {
      throw uploadError('This video is still too large after compression. Please record a shorter answer.');
    }
    if (onProgress) onProgress(1);
    return { blob, mimeType: baseType, compressed: true };
  }

  /** Shrinks photos to max 1800px JPEG; PDFs are kept as they are. */
  async function compressDocument(file) {
    const type = String(file.type || '').toLowerCase();
    const isPdf = type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    if (isPdf) {
      if (file.size > UPLOAD_LIMITS.maxDocumentBytes) {
        throw uploadError('This PDF is larger than 10 MB. Please upload a smaller file or a photo of the document.');
      }
      return { blob: file, mimeType: 'application/pdf', compressed: false };
    }
    if (!type.startsWith('image/')) {
      throw uploadError('Please choose a photo (JPG or PNG) or a PDF file.');
    }

    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = url;
      });
      URL.revokeObjectURL(url);
      const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', IMAGE_QUALITY));
      if (blob && blob.size && blob.size < file.size) {
        return { blob, mimeType: 'image/jpeg', compressed: true };
      }
    } catch (_err) {
      // Could not decode (e.g. HEIC on some browsers) — fall back to the original below
    }
    if (file.size > UPLOAD_LIMITS.maxDocumentBytes) {
      throw uploadError('This photo is larger than 10 MB. Please upload a smaller photo.');
    }
    return { blob: file, mimeType: file.type || 'image/jpeg', compressed: false };
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        resolve(result.slice(result.indexOf(',') + 1));
      };
      reader.onerror = () => reject(reader.error || new Error('Could not read file'));
      reader.readAsDataURL(blob);
    });
  }

  let appsScriptUrlPromise = null;
  function getAppsScriptUrl() {
    if (!appsScriptUrlPromise) {
      appsScriptUrlPromise = fetch('/api/scholarship/config', { cache: 'no-store' })
        .then(res => res.json())
        .then(data => (data && data.configured && data.appsScriptUrl ? data.appsScriptUrl : ''))
        .catch(() => '')
        .then(url => {
          if (!url) appsScriptUrlPromise = null; // try again next time
          return url;
        });
    }
    return appsScriptUrlPromise;
  }

  async function callAppsScript(url, payload) {
    let res;
    try {
      // text/plain keeps this a "simple" request (Apps Script does not answer CORS preflights)
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow',
      });
    } catch (_err) {
      throw uploadError('Network error while submitting your application. Please check your internet connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw uploadError(data.error || 'Unable to save your application right now. Please try again in a moment.');
    }
    return data;
  }

  /**
   * Adds the completed application to Zoho CRM as a separate entry.
   * The Google Sheet + Drive copy is already saved by now, so a Zoho problem is
   * logged and never shown to the applicant.
   */
  async function sendToZoho(details) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch('/api/scholarship/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(details),
          keepalive: true, // still delivered if the applicant closes the page
        });
        if (res.ok) return;
        console.warn('[Zoho CRM] Application not saved, HTTP', res.status);
        if (res.status < 500 || res.status === 503) return; // retrying cannot help
      } catch (_err) {
        console.warn('[Zoho CRM] Network error while saving application');
      }
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 3000));
    }
  }

  // Same formats as the accept lists in index.html and apply.html
  const PICKER_TYPES = {
    video: {
      description: 'Videos',
      accept: {
        'video/mp4': ['.mp4', '.m4v'],
        'video/quicktime': ['.mov'],
        'video/webm': ['.webm'],
        'video/3gpp': ['.3gp'],
      },
    },
    document: {
      description: 'Photos and PDF files',
      accept: { 'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'application/pdf': ['.pdf'] },
    },
  };

  /** Chrome and Edge on a computer. Phones keep the normal chooser, which also offers the camera. */
  function canUseStrictPicker() {
    const platform = (navigator.userAgentData && navigator.userAgentData.platform) || '';
    return typeof window.showOpenFilePicker === 'function' && /^(Windows|macOS|Chrome ?OS)$/i.test(platform);
  }

  /**
   * The normal chooser always adds "All files" on Windows, which brings Word and
   * other files back into view. This one can leave that choice out.
   */
  async function pickFileStrictly(kind) {
    const [handle] = await window.showOpenFilePicker({
      types: [PICKER_TYPES[kind]],
      excludeAcceptAllOption: true,
      multiple: false,
    });
    return handle.getFile();
  }

  function initScholarshipForm(formEl) {
    if (!formEl) return;
    const container = formEl.closest('.modal-window, .apply-card') || formEl.parentElement;
    const panels = Array.from(formEl.querySelectorAll('[data-step-panel]'));
    const indicators = Array.from(container.querySelectorAll('[data-step-indicator]'));
    const errorBanner = formEl.querySelector('[data-submit-error]');
    const refBox = formEl.querySelector('[data-application-id-box]');
    const refValueEl = formEl.querySelector('[data-application-id]');
    const copyRefBtn = formEl.querySelector('[data-action="copy-ref"]');
    const whatsappInput = formEl.querySelector('input[name="whatsapp"]');
    const ageInput = formEl.querySelector('input[name="age"]');
    const progressBox = formEl.querySelector('[data-upload-progress]');
    const progressBar = formEl.querySelector('[data-upload-progress-bar]');
    const progressText = formEl.querySelector('[data-upload-progress-text]');
    const fileFields = Array.from(formEl.querySelectorAll('[data-file-field]'));
    let currentStep = 0;
    let isSubmitting = false;

    // name -> { status: 'empty'|'processing'|'ready'|'error', token, promise, blob, mimeType, fileName, error }
    const fileState = {};
    // Remembers a partly-finished submission so "Submit" can resume after a network error
    let submission = null;

    function validateWhatsapp() {
      if (!whatsappInput) return;
      const val = whatsappInput.value.trim();
      if (!val) whatsappInput.setCustomValidity('WhatsApp number is required.');
      else if (!/^\d{10}$/.test(val)) whatsappInput.setCustomValidity('WhatsApp number must be exactly 10 digits.');
      else whatsappInput.setCustomValidity('');
    }

    function validateAge() {
      if (!ageInput) return;
      const raw = ageInput.value.trim();
      const age = Number(raw);
      if (!raw) ageInput.setCustomValidity('Age is required.');
      else if (!Number.isInteger(age) || age < 18 || age > 45) ageInput.setCustomValidity('This programme is open to applicants aged 18 to 45 years.');
      else ageInput.setCustomValidity('');
    }

    if (whatsappInput) {
      validateWhatsapp();
      whatsappInput.addEventListener('input', () => {
        whatsappInput.value = whatsappInput.value.replace(/\D/g, '').slice(0, 10);
        validateWhatsapp();
      });
    }
    if (ageInput) {
      validateAge();
      ageInput.addEventListener('input', validateAge);
    }

    function showError(message) {
      if (!errorBanner) return;
      errorBanner.textContent = message;
      errorBanner.hidden = false;
    }

    function clearError() {
      if (!errorBanner) return;
      errorBanner.textContent = '';
      errorBanner.hidden = true;
    }

    function setProgress(fraction, text) {
      if (!progressBox) return;
      progressBox.hidden = false;
      if (progressBar) progressBar.style.width = Math.round(Math.max(0, Math.min(1, fraction)) * 100) + '%';
      if (progressText) progressText.textContent = text;
    }

    function hideProgress() {
      if (progressBox) progressBox.hidden = true;
    }

    /* ---------- Buttons while files are being prepared ---------- */
    function setButtonBusy(btn, label, showSpinner) {
      if (!btn.dataset.idleLabel) btn.dataset.idleLabel = btn.textContent.trim();
      if (!label) {
        if (!btn.classList.contains('is-busy')) return;
        btn.classList.remove('is-busy');
        btn.disabled = false;
        btn.textContent = btn.dataset.idleLabel;
        return;
      }
      if (!btn.classList.contains('is-busy')) {
        btn.classList.add('is-busy');
        btn.disabled = true;
        btn.textContent = '';
        const spinner = document.createElement('span');
        spinner.className = 'btn-spinner';
        spinner.setAttribute('aria-hidden', 'true');
        btn.append(spinner, document.createElement('span'));
      }
      // Only the text changes between updates, so the spinner keeps turning smoothly
      btn.firstElementChild.hidden = !showSpinner;
      btn.lastElementChild.textContent = label;
    }

    /** Blocks CONTINUE / SUBMIT until the files chosen so far are ready. */
    function updateFileButtons() {
      if (isSubmitting) return; // the submit handler owns its button until it finishes
      formEl.querySelectorAll('[data-action="next"], [data-action="submit"]').forEach(btn => {
        const panel = btn.closest('[data-step-panel]');
        const isSubmit = btn.getAttribute('data-action') === 'submit';
        const busy = (isSubmit ? fileFields : fileFieldsIn(panel))
          .map(f => ({ state: fileState[f.getAttribute('data-file-field')], isVideo: f.getAttribute('data-file-kind') === 'video' }))
          .filter(item => item.state && item.state.status === 'processing');
        const video = busy.find(item => item.isVideo);
        if (!busy.length) setButtonBusy(btn, '');
        else if (video && video.state.tapAction) setButtonBusy(btn, 'TAP ABOVE TO PREPARE VIDEO', false);
        else if (video) setButtonBusy(btn, `PREPARING VIDEO… ${Math.round((video.state.progress || 0) * 100)}%`, true);
        else setButtonBusy(btn, busy.length > 1 ? 'PREPARING FILES…' : 'PREPARING FILE…', true);
      });
    }

    /* ---------- File fields ---------- */
    function renderFileField(fieldEl) {
      updateFileButtons();
      const name = fieldEl.getAttribute('data-file-field');
      const state = fileState[name] || { status: 'empty' };
      const statusEl = fieldEl.querySelector('[data-file-status]');
      const pickText = fieldEl.querySelector('[data-file-pick-text]');
      const isVideo = fieldEl.getAttribute('data-file-kind') === 'video';
      if (!pickText.dataset.defaultText) pickText.dataset.defaultText = pickText.textContent;

      fieldEl.classList.toggle('is-ready', state.status === 'ready');
      fieldEl.classList.toggle('has-error', state.status === 'error' || Boolean(state.missing));
      statusEl.classList.remove('is-ready', 'is-error');
      statusEl.textContent = '';

      if (state.status === 'empty') {
        pickText.textContent = pickText.dataset.defaultText;
        statusEl.hidden = !state.missing;
        if (state.missing) {
          statusEl.classList.add('is-error');
          statusEl.textContent = isVideo ? 'Please add this video.' : 'Please add this document.';
        }
        return;
      }

      statusEl.hidden = false;
      pickText.textContent = state.status === 'ready' ? (isVideo ? 'Change video' : 'Change file') : state.fileName;

      if (state.status === 'processing') {
        const pct = Math.round((state.progress || 0) * 100);
        const line = document.createElement('span');
        line.textContent = isVideo
          ? `Preparing your video… ${pct}% (keep this page open)`
          : 'Preparing your file…';
        statusEl.appendChild(line);
        if (isVideo) {
          const bar = document.createElement('span');
          bar.className = 'file-status-bar';
          const fill = document.createElement('span');
          fill.style.width = pct + '%';
          bar.appendChild(fill);
          statusEl.appendChild(bar);
        }
        if (state.tapAction) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'file-status-tap';
          btn.textContent = 'Tap here to prepare your video';
          btn.addEventListener('click', () => {
            const go = state.tapAction;
            state.tapAction = null;
            go();
            renderFileField(fieldEl);
          });
          statusEl.appendChild(btn);
        }
        return;
      }

      if (state.status === 'ready') {
        statusEl.classList.add('is-ready');
        const sizeNote = state.compressed
          ? `${formatBytes(state.blob.size)} (reduced from ${formatBytes(state.originalSize)})`
          : formatBytes(state.blob.size);
        statusEl.textContent = `✓ ${state.fileName} — ready (${sizeNote})`;
        return;
      }

      if (state.status === 'error') {
        statusEl.classList.add('is-error');
        statusEl.textContent = state.error;
      }
    }

    function processFile(fieldEl, file) {
      const name = fieldEl.getAttribute('data-file-field');
      const isVideo = fieldEl.getAttribute('data-file-kind') === 'video';
      const token = {};
      const state = {
        status: 'processing',
        token,
        fileName: file.name || FILE_LABELS[name],
        originalSize: file.size,
        progress: 0,
      };
      fileState[name] = state;
      renderFileField(fieldEl);

      const isCurrent = () => fileState[name] && fileState[name].token === token;
      let lastRender = 0;

      state.promise = (isVideo
        ? compressVideo(file, {
            onProgress: p => {
              if (!isCurrent()) return;
              state.progress = p;
              const now = Date.now();
              if (now - lastRender > 400) {
                lastRender = now;
                renderFileField(fieldEl);
              }
            },
            onNeedsTap: go => {
              if (!isCurrent()) return;
              state.tapAction = go;
              renderFileField(fieldEl);
            },
            isCancelled: () => !isCurrent(),
          })
        : compressDocument(file)
      )
        .then(result => {
          if (!isCurrent()) return;
          Object.assign(state, result, { status: 'ready', tapAction: null });
          renderFileField(fieldEl);
        })
        .catch(err => {
          if (!isCurrent()) return;
          state.status = 'error';
          state.tapAction = null;
          state.error = (err && err.userMessage) || 'This file could not be prepared. Please try another file.';
          renderFileField(fieldEl);
        });
    }

    fileFields.forEach(fieldEl => {
      const input = fieldEl.querySelector('input[type="file"]');
      let useNormalPicker = false;
      input.addEventListener('click', async e => {
        if (useNormalPicker || !canUseStrictPicker()) return;
        e.preventDefault();
        try {
          const file = await pickFileStrictly(fieldEl.getAttribute('data-file-kind'));
          clearError();
          processFile(fieldEl, file);
        } catch (err) {
          if (err && err.name === 'AbortError') return; // closed without choosing
          console.warn('Falling back to the normal file chooser:', err);
          useNormalPicker = true;
          setTimeout(() => input.click(), 0); // a click inside a click is ignored
        }
      });
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        input.value = ''; // allow choosing the same file again
        if (!file) return;
        clearError();
        processFile(fieldEl, file);
      });
      renderFileField(fieldEl);
    });

    function fileFieldsIn(panel) {
      return fileFields.filter(f => panel.contains(f));
    }

    /* ---------- Steps ---------- */
    function collectDetails() {
      const formData = new FormData(formEl);
      const urlParams = new URLSearchParams(window.location.search);
      const firstName = String(formData.get('firstName') || '').trim();
      const lastName = String(formData.get('lastName') || '').trim();
      return {
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`, // the Google Sheet keeps its single Full Name column
        whatsapp: String(formData.get('whatsapp') || '').trim(),
        age: String(formData.get('age') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        city: String(formData.get('city') || '').trim(),
        state: String(formData.get('state') || '').trim(),
        declarationsAccepted: ['declAccurate', 'declComplete', 'declDiscipline', 'declSelection', 'declConsent']
          .every(key => formData.get(key) === 'on'),
        utm_source: urlParams.get('utm_source') || '',
        utm_medium: urlParams.get('utm_medium') || '',
        utm_campaign: urlParams.get('utm_campaign') || '',
        pageUrl: window.location.href,
      };
    }

    function scrollToFormTop() {
      const modalWin = formEl.closest('.modal-window');
      if (modalWin) {
        modalWin.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function clearFieldErrors(panel) {
      if (!panel) return;
      panel.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
    }

    function showStep(stepIndex, shouldScroll = true) {
      currentStep = Math.max(0, Math.min(panels.length - 1, stepIndex));
      panels.forEach((panel, idx) => {
        const isCurrent = idx === currentStep;
        panel.hidden = !isCurrent;
        if (isCurrent) {
          panel.classList.remove('wizard-step-enter');
          void panel.offsetWidth;
          panel.classList.add('wizard-step-enter');
        }
      });

      indicators.forEach((ind, idx) => {
        ind.classList.toggle('active', idx <= currentStep);
        ind.classList.toggle('completed', idx < currentStep);
      });

      if (shouldScroll) {
        scrollToFormTop();
      }
    }

    function validateStep(stepIndex) {
      const panel = panels[stepIndex];
      if (!panel) return true;
      clearFieldErrors(panel);

      const fields = panel.querySelectorAll('input:not([type="file"]), select, textarea');
      for (const field of fields) {
        if (!field.checkValidity()) {
          field.classList.add('input-error');
          field.reportValidity();
          return false;
        }
      }

      let firstProblem = null;
      fileFieldsIn(panel).forEach(fieldEl => {
        const name = fieldEl.getAttribute('data-file-field');
        const state = fileState[name];
        if (!state || state.status === 'empty') {
          fileState[name] = { status: 'empty', missing: true };
          renderFileField(fieldEl);
          firstProblem = firstProblem || fieldEl;
        } else if (state.status === 'error') {
          firstProblem = firstProblem || fieldEl;
        }
      });
      if (firstProblem) {
        firstProblem.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return false;
      }
      return true;
    }

    function resetForm(shouldScroll = false) {
      formEl.reset();
      Object.keys(fileState).forEach(key => delete fileState[key]);
      fileFields.forEach(renderFileField);
      submission = null;
      validateWhatsapp();
      validateAge();
      panels.forEach(clearFieldErrors);
      clearError();
      hideProgress();
      if (refValueEl) refValueEl.textContent = '';
      if (refBox) refBox.hidden = true;
      if (copyRefBtn) copyRefBtn.textContent = 'COPY REFERENCE NUMBER';
      showStep(0, shouldScroll);
    }

    async function handleApplicationSubmit(submitBtn) {
      if (isSubmitting) return;
      clearError();
      // Re-check every step (files may have failed while the applicant moved on)
      for (let i = 0; i < panels.length - 1; i++) {
        if (!validateStep(i)) {
          if (i !== currentStep) {
            showStep(i, false);
            validateStep(i);
          }
          return;
        }
      }

      isSubmitting = true;
      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'SUBMITTING...';

      try {
        // 1. Wait for videos still being prepared
        const pending = fileFields
          .map(f => fileState[f.getAttribute('data-file-field')])
          .filter(s => s && s.status === 'processing');
        if (pending.length) {
          setProgress(0.02, "Finishing your video… please keep this page open");
          await Promise.all(pending.map(s => s.promise));
          for (let i = 0; i < panels.length - 1; i++) {
            if (!validateStep(i)) {
              showStep(i, false);
              validateStep(i);
              hideProgress();
              showError('One of your files could not be prepared. Please choose it again.');
              return;
            }
          }
        }

        const url = await getAppsScriptUrl();
        if (!url) {
          throw uploadError('Applications cannot be received right now. Please try again later.');
        }

        const details = collectDetails();
        const detailsKey = JSON.stringify(details);
        if (!submission || submission.detailsKey !== detailsKey) {
          setProgress(0.04, 'Saving your details…');
          const created = await callAppsScript(url, Object.assign({ action: 'create_application' }, details));
          submission = {
            detailsKey,
            applicationId: created.applicationId,
            rowIndex: created.rowIndex,
            folderId: created.folderId,
            folderUrl: created.folderUrl,
            uploaded: new Map(),
            fileUrls: {}, // field name -> Google Drive link, for Zoho CRM
          };
        }

        // 2. Upload files one at a time
        const items = fileFields.map(f => {
          const name = f.getAttribute('data-file-field');
          return { name, state: fileState[name] };
        });
        const totalBytes = items.reduce((sum, it) => sum + it.state.blob.size, 0) || 1;
        let doneBytes = items
          .filter(it => submission.uploaded.get(it.name) === it.state.blob)
          .reduce((sum, it) => sum + it.state.blob.size, 0);

        for (let i = 0; i < items.length; i++) {
          const { name, state } = items[i];
          if (submission.uploaded.get(name) === state.blob) continue;
          setProgress(
            0.06 + 0.9 * (doneBytes / totalBytes),
            `Uploading ${FILE_LABELS[name]} (${i + 1} of ${items.length}, ${formatBytes(state.blob.size)})…`
          );
          const base64Data = await blobToBase64(state.blob);
          const baseName = (state.fileName || name).replace(/\.[^.]+$/, '');
          const saved = await callAppsScript(url, {
            action: 'upload_file',
            applicationId: submission.applicationId,
            rowIndex: submission.rowIndex,
            folderId: submission.folderId,
            fileType: name,
            fileName: `${baseName}.${extensionForMime(state.mimeType)}`,
            mimeType: state.mimeType,
            base64Data,
          });
          submission.uploaded.set(name, state.blob);
          submission.fileUrls[name] = saved.fileUrl || '';
          doneBytes += state.blob.size;
        }

        // 3. Mark complete
        setProgress(0.98, 'Finishing…');
        await callAppsScript(url, {
          action: 'finalize_application',
          applicationId: submission.applicationId,
          rowIndex: submission.rowIndex,
        });

        const applicationId = submission.applicationId;
        sendToZoho(Object.assign({
          applicationId,
          folderUrl: submission.folderUrl,
          videoUrl: submission.fileUrls.videoAnswer,
          incomeCertificateUrl: submission.fileUrls.incomeCertificate,
          aadhaarFrontUrl: submission.fileUrls.aadhaarFront,
          aadhaarBackUrl: submission.fileUrls.aadhaarBack,
        }, details));
        submission = null;
        Object.keys(fileState).forEach(key => delete fileState[key]); // finished: reopening starts fresh
        hideProgress();
        if (refValueEl) refValueEl.textContent = applicationId;
        if (refBox) refBox.hidden = false;
        trackEvent('generate_lead', {
          application_id: applicationId,
          website_bucket: 'Bharatyogakrantionline',
        });
        if (typeof window.bumpSubmissionCount === 'function') {
          window.bumpSubmissionCount();
        } else if (typeof window.refreshSubmissionCount === 'function') {
          window.refreshSubmissionCount();
        }
        showStep(panels.length - 1, true);
      } catch (err) {
        hideProgress();
        showError(
          (err && err.userMessage) ||
            'Unable to submit your application right now. Please try again in a moment.'
        );
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
        updateFileButtons(); // a file may have been changed while submitting
      }
    }

    formEl.addEventListener('input', e => {
      if (e.target.classList?.contains('input-error') && e.target.checkValidity()) {
        e.target.classList.remove('input-error');
      }
    });

    formEl.addEventListener('change', e => {
      if (e.target.classList?.contains('input-error') && e.target.checkValidity()) {
        e.target.classList.remove('input-error');
      }
    });

    formEl.querySelectorAll('[data-action="next"]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!validateStep(currentStep)) return;
        trackEvent('scholarship_step_complete', {
          step_number: currentStep + 1,
          form_id: formEl.id || 'scholarship_form',
        });
        showStep(currentStep + 1, true);
      });
    });

    formEl.querySelectorAll('[data-action="submit"]').forEach(btn => {
      btn.addEventListener('click', () => {
        handleApplicationSubmit(btn);
      });
    });

    if (copyRefBtn) {
      copyRefBtn.addEventListener('click', async () => {
        const refText = refValueEl ? refValueEl.textContent.trim() : '';
        if (!refText) return;
        try {
          await navigator.clipboard.writeText(refText);
          copyRefBtn.textContent = 'COPIED!';
          setTimeout(() => {
            copyRefBtn.textContent = 'COPY REFERENCE NUMBER';
          }, 2000);
        } catch (_err) {
          // Clipboard API may be unavailable on insecure origins
        }
      });
    }

    formEl.querySelectorAll('[data-action="back"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = parseInt(btn.getAttribute('data-target-step'), 10);
        showStep(Number.isNaN(target) ? currentStep - 1 : target, true);
      });
    });

    formEl.querySelectorAll('[data-action="reset"]').forEach(btn => {
      btn.addEventListener('click', () => {
        resetForm(true);
      });
    });

    formEl.addEventListener('submit', e => {
      e.preventDefault();
    });

    showStep(0, false);
    wizardControllers.set(formEl, {
      resetForm,
      showStep,
      isBusy: () =>
        isSubmitting ||
        Object.values(fileState).some(s => s.status === 'processing' || s.status === 'ready'),
    });
  }

  /* ========================================================================
     3. APPLICATION MODAL
     ======================================================================== */
  function openModal(modalId) {
    document.querySelectorAll('.modal-backdrop.open').forEach(existingModal => {
      existingModal.classList.remove('open');
      existingModal.setAttribute('aria-hidden', 'true');
    });

    const mobileBackdrop = document.getElementById('mobile-nav-backdrop');
    if (mobileBackdrop?.classList.contains('open')) {
      mobileBackdrop.classList.remove('open');
      mobileBackdrop.setAttribute('aria-hidden', 'true');
    }

    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    const firstInput = modal.querySelector('input:not([type="hidden"]), select, button:not(.modal-close-btn)');
    if (firstInput) {
      setTimeout(() => firstInput.focus(), 100);
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function initModals() {
    const modalForm = document.getElementById('application-wizard-form');

    document.querySelectorAll('.trigger-apply-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        const controller = modalForm ? wizardControllers.get(modalForm) : null;
        // Keep an applicant's videos/documents if they closed the form part-way
        if (controller && !controller.isBusy()) {
          controller.resetForm(false);
        }
        trackEvent('apply_modal_open', { form_type: 'scholarship_modal' });
        openModal('modal-application');
      });
    });

    document.querySelectorAll('.modal-backdrop .modal-close-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const backdrop = btn.closest('.modal-backdrop');
        if (backdrop) closeModal(backdrop.id);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', e => {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.open').forEach(m => closeModal(m.id));
      }
    });
  }

  /* ========================================================================
     4. SCROLL REVEAL & ANIMATED STAT COUNTERS
     ======================================================================== */
  function initStatCounters() {
    const statEls = document.querySelectorAll('[data-count-to]');
    if (!statEls.length) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) return;

    function formatValue(val, formatLocale) {
      return formatLocale ? val.toLocaleString(formatLocale) : String(val);
    }

    function runCounter(el) {
      if (el.dataset.counted === '1') return;
      el.dataset.counted = '1';

      const target = parseInt(el.getAttribute('data-count-to'), 10);
      const suffix = el.getAttribute('data-count-suffix') || '';
      const formatLocale = el.getAttribute('data-count-format') || '';
      if (Number.isNaN(target)) return;

      const duration = 1200;
      const startTime = performance.now();

      function tick(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.max(1, Math.round(eased * target));
        el.textContent = formatValue(current, formatLocale) + suffix;

        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          el.textContent = formatValue(target, formatLocale) + suffix;
        }
      }

      el.textContent = '0' + suffix;
      requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          runCounter(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.35 });

    statEls.forEach(el => observer.observe(el));
  }

  function initScrollReveal() {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const staggerGroups = [
      { selector: '.stats-hygge-grid .stat-hygge-card', variant: 'reveal-scale', stepMs: 75 },
      { selector: '.sage-pillars-grid .sage-pillar-item', variant: '', stepMs: 90 },
      { selector: '.education-cards-stack .eligibility-hygge-card', variant: '', stepMs: 100 },
      { selector: '.batches-hygge-grid .batch-hygge-card', variant: '', stepMs: 100 },
      { selector: '.journey-hygge-grid .journey-hygge-step', variant: '', stepMs: 80 }
    ];

    staggerGroups.forEach(({ selector, variant, stepMs }) => {
      const items = document.querySelectorAll(selector);
      items.forEach((item, idx) => {
        item.classList.add('reveal-child');
        if (variant) item.classList.add(variant);
        item.style.transitionDelay = `${Math.min(idx, 5) * stepMs}ms`;
      });
    });

    const revealEls = document.querySelectorAll('.reveal-on-scroll, .reveal-child');
    if (!revealEls.length) return;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealEls.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          el.classList.add('is-visible');
          obs.unobserve(el);
          if (el.style.transitionDelay) {
            setTimeout(() => {
              el.style.transitionDelay = '';
            }, 950);
          }
        }
      });
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -24px 0px'
    });

    revealEls.forEach(el => observer.observe(el));
  }

  /* ========================================================================
     5. LIVE SUBMISSION COUNTER (TOP RIBBON)
     ======================================================================== */
  function initLiveSubmissionCounter() {
    const BASE_COUNT = 100;
    const counterPills = document.querySelectorAll('.top-bar-counter');
    const countEls = document.querySelectorAll('[data-submission-count]');
    const labelEls = document.querySelectorAll('[data-submission-label]');
    if (!countEls.length) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let displayedCount = 0;
    let hasAnimatedInitial = false;
    let activeRaf = null;
    let localFloor = 0;
    let lastTarget = 0;

    function applyText(num) {
      const safeNum = Math.max(0, Math.round(num));
      const formatted = safeNum.toLocaleString('en-IN');
      const label = safeNum === 1 ? 'Application Received' : 'Applications Received';
      countEls.forEach(el => {
        el.textContent = formatted;
      });
      labelEls.forEach(el => {
        el.textContent = label;
      });
    }

    function triggerPulse() {
      if (prefersReduced) return;
      counterPills.forEach(pill => {
        pill.classList.remove('is-updating');
        void pill.offsetWidth;
        pill.classList.add('is-updating');
      });
    }

    function animateTo(targetRaw, durationMs) {
      const target = Math.max(BASE_COUNT, localFloor, parseInt(String(targetRaw), 10) || BASE_COUNT);
      lastTarget = target;

      if (prefersReduced) {
        displayedCount = target;
        applyText(target);
        return;
      }

      if (activeRaf !== null) {
        cancelAnimationFrame(activeRaf);
        activeRaf = null;
      }

      const startValue = displayedCount;
      if (hasAnimatedInitial && startValue === target) return;

      const isIncrement = hasAnimatedInitial && target > startValue;
      const startTime = performance.now();

      function tick(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(startValue + (target - startValue) * eased);
        displayedCount = current;
        applyText(current);

        if (progress < 1) {
          activeRaf = requestAnimationFrame(tick);
        } else {
          displayedCount = target;
          applyText(target);
          activeRaf = null;
          if (isIncrement) triggerPulse();
        }
      }

      if (!hasAnimatedInitial) {
        hasAnimatedInitial = true;
        triggerPulse();
      }
      activeRaf = requestAnimationFrame(tick);
    }

    async function fetchCount() {
      try {
        const res = await fetch('/api/scholarship/count', {
          method: 'GET',
          cache: 'no-store',
        });
        if (!res.ok) {
          if (!hasAnimatedInitial) animateTo(BASE_COUNT, 1100);
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (data && data.ok && typeof data.count === 'number') {
          animateTo(data.count, hasAnimatedInitial ? 650 : 1100);
        } else if (!hasAnimatedInitial) {
          animateTo(BASE_COUNT, 1100);
        }
      } catch (_err) {
        if (!hasAnimatedInitial) animateTo(BASE_COUNT, 1100);
      }
    }

    window.refreshSubmissionCount = fetchCount;
    // Called right after a successful application: count goes up by 1 at once,
    // then re-syncs with the Google Sheet a few seconds later.
    window.bumpSubmissionCount = () => {
      localFloor = Math.max(lastTarget, displayedCount, BASE_COUNT) + 1;
      animateTo(localFloor, 650);
      setTimeout(fetchCount, 4000);
    };
    animateTo(BASE_COUNT, 1100);
    fetchCount();

    setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchCount();
      }
    }, 30000);
  }

  /* ========================================================================
     INITIALIZATION
     ======================================================================== */
  function init() {
    initNavigationAndScroll();
    document.querySelectorAll('[data-scholarship-form]').forEach(initScholarshipForm);
    initModals();
    initScrollReveal();
    initStatCounters();
    initLiveSubmissionCounter();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
