/**
 * Akshar Yoga Kendraa Free 45-Day Online 200-Hour TTC Scholarship Program (India)
 * Interactive Mechanics, Form Validation & Admissions Routing
 */

(function () {
  'use strict';

  const CONFIG = {
    whatsappNumber: '918971700394',
    programName: 'Free 45-Day Online 200-Hour Yoga TTC Scholarship',
    maxDocSizeBytes: 5 * 1024 * 1024,
    maxVideoSizeBytes: 50 * 1024 * 1024
  };

  /* ========================================================================
     1. UTM & ATTRIBUTION TRACKING
     ======================================================================== */
  function captureAttribution() {
    const params = new URLSearchParams(window.location.search);
    const trackingKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
    const utmData = {};

    trackingKeys.forEach(key => {
      const val = params.get(key);
      if (val) {
        utmData[key] = val;
        sessionStorage.setItem('ay_' + key, val);
      }
    });

    if (Object.keys(utmData).length > 0) {
      sessionStorage.setItem('ay_attribution_captured', JSON.stringify(utmData));
    }
  }

  function getAttributionData() {
    try {
      const stored = sessionStorage.getItem('ay_attribution_captured');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }

  function trackEvent(eventName, metadata = {}) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: eventName,
      program: CONFIG.programName,
      ...metadata,
      ...getAttributionData()
    });
  }

  /* ========================================================================
     2. HEADER, MOBILE DRAWER, SMOOTH SCROLL & STICKY BAR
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
      if (docHeight > 0) {
        const pct = Math.min(100, Math.max(0, (scrollY / docHeight) * 100));
        if (progressBar) {
          progressBar.style.width = pct.toFixed(1) + '%';
        }
        if (pct >= 50 && !window.__scrolled50) {
          window.__scrolled50 = true;
          trackEvent('scroll_50');
        }
        if (pct >= 90 && !window.__scrolled90) {
          window.__scrolled90 = true;
          trackEvent('scroll_90');
        }
      }
    }, { passive: true });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        const targetId = this.getAttribute('href');
        if (targetId && targetId.length > 1) {
          const targetEl = document.querySelector(targetId);
          if (targetEl) {
            e.preventDefault();
            const headerOffset = 82;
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
     4. MODALS & SCHOLARSHIP APPLICATION WIZARD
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
    document.querySelectorAll('.trigger-apply-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        resetWizard();
        openModal('modal-application');
        trackEvent('scholarship_modal_opened');
      });
    });

    document.querySelectorAll('.trigger-admissions-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        resetEligibilityChecker();
        openModal('modal-admissions');
        trackEvent('admissions_modal_opened');
      });
    });

    document.querySelectorAll('.trigger-curriculum-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        openModal('modal-curriculum');
        trackEvent('curriculum_modal_opened');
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

  const step1Panel = document.getElementById('form-step-1');
  const step2Panel = document.getElementById('form-step-2');
  const step3Panel = document.getElementById('form-step-3');
  const successPanel = document.getElementById('application-success-view');
  const ind1 = document.getElementById('indicator-step-1');
  const ind2 = document.getElementById('indicator-step-2');
  const ind3 = document.getElementById('indicator-step-3');

  const uploadedFiles = {
    aadhaarFront: null,
    aadhaarBack: null,
    incomeDoc: null,
    videoAnswer: null
  };
  const previewObjectUrls = {
    aadhaarFront: null,
    aadhaarBack: null,
    incomeDoc: null,
    videoAnswer: null
  };

  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function revokePreviewUrl(key) {
    if (previewObjectUrls[key]) {
      URL.revokeObjectURL(previewObjectUrls[key]);
      previewObjectUrls[key] = null;
    }
  }

  function clearUploadedFile(key, inputId, previewId) {
    uploadedFiles[key] = null;
    revokePreviewUrl(key);
    const input = document.getElementById(inputId);
    if (input) input.value = '';
    const preview = document.getElementById(previewId);
    if (preview) {
      preview.replaceChildren();
      preview.style.display = 'none';
    }
    const zone = document.querySelector(`[data-dropzone="${key}"]`);
    zone?.classList.remove('has-file', 'input-error');
  }

  function animateWizardStep(panelEl) {
    if (!panelEl) return;
    panelEl.classList.remove('wizard-step-enter');
    void panelEl.offsetWidth;
    panelEl.classList.add('wizard-step-enter');
  }

  function scrollModalTop() {
    const modalWin = document.querySelector('#modal-application .modal-window');
    if (modalWin) modalWin.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function clearValidationErrors(container) {
    if (!container) return;
    container.querySelectorAll('.inline-error-msg').forEach(el => el.remove());
    container.querySelectorAll('.input-error').forEach(el => el.classList.remove('input-error'));
  }

  function showInlineError(inputEl, message) {
    if (!inputEl) return;
    inputEl.classList.add('input-error');
    const errorMsg = document.createElement('div');
    errorMsg.className = 'inline-error-msg';
    errorMsg.style.cssText = 'color: #C0392B; font-size: 0.78rem; margin-top: 4px; font-weight: 500;';
    errorMsg.textContent = message;

    const parent = inputEl.closest('.upload-field-wrap') || inputEl.closest('.declaration-check-item') || inputEl.closest('.form-group') || inputEl.parentElement;
    if (parent) {
      if (parent.classList.contains('declaration-check-item')) {
        parent.insertAdjacentElement('afterend', errorMsg);
      } else {
        parent.appendChild(errorMsg);
      }
    } else {
      inputEl.insertAdjacentElement('afterend', errorMsg);
    }
    inputEl.focus?.();
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

  function syncIncomeDocTypeUI() {
    const selected = document.querySelector('input[name="incomeDocType"]:checked');
    const selectedVal = selected ? selected.value : 'BPL Card';
    document.querySelectorAll('input[name="incomeDocType"]').forEach(radio => {
      radio.closest('.doc-type-pill')?.classList.toggle('selected', radio.checked);
    });
    const dropLabel = document.getElementById('income-doc-drop-label');
    if (dropLabel) {
      dropLabel.textContent = `Upload ${selectedVal} *`;
    }
  }

  function bindUploadField({ key, inputId, previewId, kind, maxBytes }) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    const zone = document.querySelector(`[data-dropzone="${key}"]`);
    if (!input || !preview || !zone) return;

    function handleFile(file) {
      clearValidationErrors(zone.closest('.upload-field-wrap'));
      if (!file) return;

      const isDocValid = file.type.startsWith('image/') || file.type === 'application/pdf';
      const isVideoValid = file.type.startsWith('video/');

      if (kind === 'doc' && !isDocValid) {
        clearUploadedFile(key, inputId, previewId);
        showInlineError(zone, 'Please upload a valid JPG, PNG, WebP, or PDF file.');
        return;
      }
      if (kind === 'video' && !isVideoValid) {
        clearUploadedFile(key, inputId, previewId);
        showInlineError(zone, 'Please upload a valid video file (MP4, MOV, or WebM).');
        return;
      }
      if (file.size > maxBytes) {
        const limitMb = Math.round(maxBytes / (1024 * 1024));
        clearUploadedFile(key, inputId, previewId);
        showInlineError(zone, `File exceeds the ${limitMb} MB limit. Please upload a smaller file.`);
        return;
      }

      uploadedFiles[key] = file;
      revokePreviewUrl(key);
      const objectUrl = URL.createObjectURL(file);
      previewObjectUrls[key] = objectUrl;
      zone.classList.add('has-file');
      zone.classList.remove('input-error');

      preview.replaceChildren();

      if (kind === 'video') {
        const videoEl = document.createElement('video');
        videoEl.className = 'upload-video-player';
        videoEl.controls = true;
        videoEl.playsInline = true;
        videoEl.src = objectUrl;

        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 10px;';

        const meta = document.createElement('div');
        meta.className = 'upload-preview-meta';
        const nameEl = document.createElement('span');
        nameEl.className = 'upload-preview-name';
        nameEl.textContent = file.name;
        const sizeEl = document.createElement('span');
        sizeEl.className = 'upload-preview-size';
        sizeEl.textContent = `${formatFileSize(file.size)} • Ready for review`;
        meta.append(nameEl, sizeEl);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'upload-remove-btn';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', () => clearUploadedFile(key, inputId, previewId));

        row.append(meta, removeBtn);
        preview.append(videoEl, row);
      } else {
        if (file.type === 'application/pdf') {
          const pdfBadge = document.createElement('span');
          pdfBadge.className = 'upload-preview-pdf';
          pdfBadge.textContent = 'PDF';
          preview.appendChild(pdfBadge);
        } else {
          const img = document.createElement('img');
          img.className = 'upload-preview-thumb';
          img.src = objectUrl;
          img.alt = file.name;
          preview.appendChild(img);
        }

        const meta = document.createElement('div');
        meta.className = 'upload-preview-meta';
        const nameEl = document.createElement('span');
        nameEl.className = 'upload-preview-name';
        nameEl.textContent = file.name;
        const sizeEl = document.createElement('span');
        sizeEl.className = 'upload-preview-size';
        sizeEl.textContent = `${formatFileSize(file.size)} • Attached`;
        meta.append(nameEl, sizeEl);

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'upload-remove-btn';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', () => clearUploadedFile(key, inputId, previewId));

        preview.append(meta, removeBtn);
      }

      preview.style.display = 'flex';
      trackEvent('scholarship_file_selected', { field: key, type: file.type, size: file.size });
    }

    input.addEventListener('change', () => {
      if (input.files && input.files[0]) {
        handleFile(input.files[0]);
      }
    });

    ['dragenter', 'dragover'].forEach(evtName => {
      zone.addEventListener(evtName, e => {
        e.preventDefault();
        zone.classList.add('is-dragover');
      });
    });

    ['dragleave', 'drop'].forEach(evtName => {
      zone.addEventListener(evtName, e => {
        e.preventDefault();
        zone.classList.remove('is-dragover');
      });
    });

    zone.addEventListener('drop', e => {
      const file = e.dataTransfer?.files?.[0];
      if (file) handleFile(file);
    });
  }

  function buildApplicationFormData(leadData) {
    const formData = new FormData();
    formData.append('payload', JSON.stringify(leadData));
    if (uploadedFiles.aadhaarFront) formData.append('aadhaarFront', uploadedFiles.aadhaarFront);
    if (uploadedFiles.aadhaarBack) formData.append('aadhaarBack', uploadedFiles.aadhaarBack);
    if (uploadedFiles.incomeDoc) formData.append('incomeDoc', uploadedFiles.incomeDoc);
    if (uploadedFiles.videoAnswer) formData.append('videoAnswer', uploadedFiles.videoAnswer);
    return formData;
  }

  function resetWizard() {
    clearValidationErrors(document.getElementById('application-wizard-form'));
    if (step1Panel) step1Panel.style.display = 'block';
    if (step2Panel) step2Panel.style.display = 'none';
    if (step3Panel) step3Panel.style.display = 'none';
    if (successPanel) successPanel.style.display = 'none';
    ind1?.classList.add('active');
    ind1?.classList.remove('completed');
    ind2?.classList.remove('active', 'completed');
    ind3?.classList.remove('active', 'completed');
    syncIncomeDocTypeUI();
    scrollModalTop();
  }

  function initWizard() {
    const wizardForm = document.getElementById('application-wizard-form');
    const step1NextBtn = document.getElementById('btn-step-1-next');
    const step2BackBtn = document.getElementById('btn-step-2-back');
    const step2NextBtn = document.getElementById('btn-step-2-next');
    const step3BackBtn = document.getElementById('btn-step-3-back');

    document.querySelectorAll('input[name="incomeDocType"]').forEach(radio => {
      radio.addEventListener('change', syncIncomeDocTypeUI);
    });
    syncIncomeDocTypeUI();

    bindUploadField({
      key: 'aadhaarFront',
      inputId: 'app-aadhaar-front',
      previewId: 'preview-aadhaar-front',
      kind: 'doc',
      maxBytes: CONFIG.maxDocSizeBytes
    });
    bindUploadField({
      key: 'aadhaarBack',
      inputId: 'app-aadhaar-back',
      previewId: 'preview-aadhaar-back',
      kind: 'doc',
      maxBytes: CONFIG.maxDocSizeBytes
    });
    bindUploadField({
      key: 'incomeDoc',
      inputId: 'app-income-doc',
      previewId: 'preview-income-doc',
      kind: 'doc',
      maxBytes: CONFIG.maxDocSizeBytes
    });
    bindUploadField({
      key: 'videoAnswer',
      inputId: 'app-video-upload',
      previewId: 'preview-video-upload',
      kind: 'video',
      maxBytes: CONFIG.maxVideoSizeBytes
    });

    step1NextBtn?.addEventListener('click', () => {
      clearValidationErrors(step1Panel);

      const nameEl = document.getElementById('app-name');
      const emailEl = document.getElementById('app-email');
      const phoneEl = document.getElementById('app-phone');
      const ageEl = document.getElementById('app-age');
      const eduEl = document.getElementById('app-education');
      const countryEl = document.getElementById('app-country');

      const name = nameEl.value.trim();
      const email = emailEl.value.trim();
      const phone = phoneEl.value.trim();
      const ageNum = parseInt(ageEl.value, 10);
      const education = eduEl.value.trim();
      const country = countryEl.value.trim();

      if (!name || name.length < 2) {
        showInlineError(nameEl, 'Please enter your full legal name.');
        return;
      }
      if (!email || !validateEmail(email)) {
        showInlineError(emailEl, 'Please enter a valid email address.');
        return;
      }
      if (!phone || phone.replace(/\D/g, '').length < 10) {
        showInlineError(phoneEl, 'Please enter a valid 10-digit Indian WhatsApp / mobile number.');
        return;
      }
      if (Number.isNaN(ageNum) || ageNum < 18 || ageNum > 45) {
        showInlineError(ageEl, 'Applicants must be between 18 and 45 years old.');
        return;
      }
      if (!education) {
        showInlineError(eduEl, 'Please select your highest education qualification.');
        return;
      }
      if (!country || country.length < 2) {
        showInlineError(countryEl, 'Please enter your City & State in India.');
        return;
      }

      step1Panel.style.display = 'none';
      step2Panel.style.display = 'block';
      animateWizardStep(step2Panel);
      ind1?.classList.remove('active');
      ind1?.classList.add('completed');
      ind2?.classList.add('active');
      scrollModalTop();
      trackEvent('scholarship_step_1_completed', { education });
    });

    step2BackBtn?.addEventListener('click', () => {
      clearValidationErrors(step2Panel);
      step2Panel.style.display = 'none';
      step1Panel.style.display = 'block';
      animateWizardStep(step1Panel);
      ind2?.classList.remove('active');
      ind1?.classList.remove('completed');
      ind1?.classList.add('active');
      scrollModalTop();
    });

    step2NextBtn?.addEventListener('click', () => {
      clearValidationErrors(step2Panel);

      const incomeEl = document.getElementById('app-income');
      const aadhaarFrontZone = document.querySelector('[data-dropzone="aadhaarFront"]');
      const aadhaarBackZone = document.querySelector('[data-dropzone="aadhaarBack"]');
      const incomeDocZone = document.querySelector('[data-dropzone="incomeDoc"]');
      const incomeDocType = document.querySelector('input[name="incomeDocType"]:checked')?.value || 'BPL Card';

      if (!incomeEl.value) {
        showInlineError(incomeEl, 'Please select your annual family income bracket (less than ₹7 Lakhs/annum).');
        return;
      }
      if (!uploadedFiles.aadhaarFront) {
        showInlineError(aadhaarFrontZone, 'Please upload the front side of your Aadhaar Card.');
        return;
      }
      if (!uploadedFiles.aadhaarBack) {
        showInlineError(aadhaarBackZone, 'Please upload the back side of your Aadhaar Card.');
        return;
      }
      if (!uploadedFiles.incomeDoc) {
        showInlineError(incomeDocZone, `Please upload your ${incomeDocType}.`);
        return;
      }

      step2Panel.style.display = 'none';
      step3Panel.style.display = 'block';
      animateWizardStep(step3Panel);
      ind2?.classList.remove('active');
      ind2?.classList.add('completed');
      ind3?.classList.add('active');
      scrollModalTop();
      trackEvent('scholarship_step_2_completed', { income: incomeEl.value, incomeDocType });
    });

    step3BackBtn?.addEventListener('click', () => {
      clearValidationErrors(step3Panel);
      step3Panel.style.display = 'none';
      step2Panel.style.display = 'block';
      animateWizardStep(step2Panel);
      ind3?.classList.remove('active');
      ind2?.classList.remove('completed');
      ind2?.classList.add('active');
      scrollModalTop();
    });

    wizardForm?.addEventListener('submit', e => {
      e.preventDefault();
      clearValidationErrors(step3Panel);

      const declHealthEl = document.getElementById('app-decl-health');
      const declBackgroundEl = document.getElementById('app-decl-background');
      const declIncomeEl = document.getElementById('app-decl-income');
      const commitmentEl = document.getElementById('app-commitment');

      if (!declHealthEl.checked) {
        showInlineError(declHealthEl, 'Please confirm the health fitness declaration.');
        return;
      }
      if (!declBackgroundEl.checked) {
        showInlineError(declBackgroundEl, 'Please confirm you have no prior criminal record and accept the background check.');
        return;
      }
      if (!declIncomeEl.checked) {
        showInlineError(declIncomeEl, 'Please confirm that your annual family income is less than ₹7 Lakhs/annum.');
        return;
      }
      if (!commitmentEl.checked) {
        showInlineError(commitmentEl, 'Please confirm Indian citizenship, age (18 to 45), education, and 85% live attendance commitment.');
        return;
      }

      const name = document.getElementById('app-name').value.trim();
      const email = document.getElementById('app-email').value.trim();
      const phoneCode = document.getElementById('app-phone-code')?.value || '';
      const phone = phoneCode + ' ' + document.getElementById('app-phone').value.trim();
      const age = document.getElementById('app-age').value.trim();
      const education = document.getElementById('app-education').value.trim();
      const country = document.getElementById('app-country').value.trim();
      const batch = document.getElementById('app-batch').value;
      const income = document.getElementById('app-income').value;
      const incomeDocType = document.querySelector('input[name="incomeDocType"]:checked')?.value || 'BPL Card';
      const experience = document.getElementById('app-experience').value;

      const documentsMeta = {
        aadhaarFront: uploadedFiles.aadhaarFront ? { name: uploadedFiles.aadhaarFront.name, size: uploadedFiles.aadhaarFront.size } : null,
        aadhaarBack: uploadedFiles.aadhaarBack ? { name: uploadedFiles.aadhaarBack.name, size: uploadedFiles.aadhaarBack.size } : null,
        incomeDocType,
        incomeDoc: uploadedFiles.incomeDoc ? { name: uploadedFiles.incomeDoc.name, size: uploadedFiles.incomeDoc.size } : null,
        videoAnswer: uploadedFiles.videoAnswer ? { name: uploadedFiles.videoAnswer.name, size: uploadedFiles.videoAnswer.size } : null
      };

      const declarations = {
        noHealthIssues: declHealthEl.checked,
        noCriminalRecordAndBackgroundCheck: declBackgroundEl.checked,
        annualIncomeBelow7Lakhs: declIncomeEl.checked,
        indianCitizenAge18To45AndAttendance: commitmentEl.checked
      };

      const leadData = {
        id: 'SCH-' + Date.now().toString(36).toUpperCase(),
        program: CONFIG.programName,
        name,
        email,
        phone,
        age,
        education,
        country,
        batch,
        income,
        incomeDocType,
        experience,
        documents: documentsMeta,
        declarations,
        utm: getAttributionData(),
        submittedAt: new Date().toISOString()
      };

      // Storage-ready multipart FormData prepared for future backend upload integration
      window.ayLastApplicationFormData = buildApplicationFormData(leadData);

      const savedApps = JSON.parse(localStorage.getItem('ay_applications') || '[]');
      savedApps.push(leadData);
      localStorage.setItem('ay_applications', JSON.stringify(savedApps));

      const videoStatus = uploadedFiles.videoAnswer
        ? `Attached (${uploadedFiles.videoAnswer.name})`
        : 'Not uploaded';

      const waMessage =
        `Namaste Akshar Yoga Kendraa Scholarship Desk!%0A%0A` +
        `I have submitted my Free 45-Day Online 200-Hour TTC Scholarship Application:%0A` +
        `• Reference: ${encodeURIComponent(leadData.id)}%0A` +
        `• Name: ${encodeURIComponent(name)}%0A` +
        `• Age / Education: ${encodeURIComponent(age)} yrs | ${encodeURIComponent(education)}%0A` +
        `• Email: ${encodeURIComponent(email)}%0A` +
        `• Location: ${encodeURIComponent(country)}%0A` +
        `• Preferred Daily Batch: ${encodeURIComponent(batch)}%0A` +
        `• Annual Family Income: ${encodeURIComponent(income)}%0A` +
        `• Aadhaar Card: Front & Back attached%0A` +
        `• Income Proof: ${encodeURIComponent(incomeDocType)} attached%0A` +
        `• 3-Question Video: ${encodeURIComponent(videoStatus)}%0A` +
        `• Declarations: Indian citizen, No health issues, No prior criminal record & background check consent, Income < ₹7L/yr, Age 18 to 45 & 85% live attendance accepted%0A` +
        `• Yoga Background: ${encodeURIComponent(experience)}%0A%0A` +
        `Please share next steps for screening & document verification.`;

      const waUrl = `https://wa.me/${CONFIG.whatsappNumber}?text=${waMessage}`;
      const waBtn = document.getElementById('whatsapp-confirm-link');
      if (waBtn) {
        waBtn.href = waUrl;
      }

      const applicantSpan = document.getElementById('success-applicant-name');
      if (applicantSpan) {
        applicantSpan.textContent = name;
      }

      step3Panel.style.display = 'none';
      successPanel.style.display = 'block';
      animateWizardStep(successPanel);
      ind3?.classList.remove('active');
      ind3?.classList.add('completed');
      scrollModalTop();
      trackEvent('scholarship_application_submitted', {
        batch,
        income,
        incomeDocType,
        hasVideo: Boolean(uploadedFiles.videoAnswer)
      });

      let redirectNotice = successPanel.querySelector('.redirect-countdown-notice');
      if (!redirectNotice) {
        redirectNotice = document.createElement('p');
        redirectNotice.className = 'redirect-countdown-notice';
        redirectNotice.style.cssText = 'font-size: 0.85rem; color: var(--hygge-sage-dark); margin-top: 12px; font-weight: 600;';
        successPanel.appendChild(redirectNotice);
      }

      let countdown = 3;
      redirectNotice.textContent = `Redirecting you to WhatsApp in ${countdown}s...`;
      const timer = setInterval(() => {
        countdown -= 1;
        if (countdown > 0) {
          redirectNotice.textContent = `Redirecting you to WhatsApp in ${countdown}s...`;
        } else {
          clearInterval(timer);
          redirectNotice.textContent = 'Opening WhatsApp Admissions Desk...';
          window.location.href = waUrl;
        }
      }, 1000);
    });
  }

  /* ========================================================================
     5. READ-ONLY ELIGIBILITY MODAL & CALLBACK FORM
     ======================================================================== */
  function resetEligibilityChecker() {
    const cbForm = document.getElementById('admissions-callback-form');
    const cbToggle = document.getElementById('btn-toggle-callback-form');
    if (cbForm) cbForm.style.display = 'none';
    if (cbToggle) cbToggle.setAttribute('aria-expanded', 'false');
  }

  function initEligibilityChecker() {
    const toggleBtn = document.getElementById('btn-toggle-callback-form');
    const cbForm = document.getElementById('admissions-callback-form');
    toggleBtn?.addEventListener('click', () => {
      if (!cbForm) return;
      const isHidden = cbForm.style.display === 'none';
      cbForm.style.display = isHidden ? 'block' : 'none';
      toggleBtn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
    });
  }

  function initCallbackForm() {
    const callbackForm = document.getElementById('admissions-callback-form');
    if (!callbackForm) return;

    callbackForm.addEventListener('submit', e => {
      e.preventDefault();
      clearValidationErrors(callbackForm);

      const nameEl = document.getElementById('cb-name');
      const phoneEl = document.getElementById('cb-phone');
      const name = nameEl.value.trim();
      const phone = phoneEl.value.trim();
      const interest = document.getElementById('cb-interest').value;

      if (!name || name.length < 2) {
        showInlineError(nameEl, 'Please enter your full name.');
        return;
      }
      if (!phone || phone.replace(/\D/g, '').length < 7) {
        showInlineError(phoneEl, 'Please enter a valid contact number.');
        return;
      }

      const savedCallbacks = JSON.parse(localStorage.getItem('ay_callbacks') || '[]');
      savedCallbacks.push({
        program: CONFIG.programName,
        name,
        phone,
        interest,
        submittedAt: new Date().toISOString()
      });
      localStorage.setItem('ay_callbacks', JSON.stringify(savedCallbacks));

      trackEvent('scholarship_callback_requested', { interest });

      const waText = encodeURIComponent(
        `Namaste Akshar Yoga Kendraa! I am ${name} (${phone}). I have a scholarship eligibility question regarding: ${interest} (45-Day Online 200h TTC).`
      );
      const waUrl = `https://wa.me/${CONFIG.whatsappNumber}?text=${waText}`;

      const submitBtn = callbackForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.textContent = 'Opening WhatsApp...';
        submitBtn.disabled = true;
      }

      setTimeout(() => {
        closeModal('modal-admissions');
        if (submitBtn) {
          submitBtn.textContent = 'Request Scholarship Callback';
          submitBtn.disabled = false;
        }
        window.location.href = waUrl;
      }, 600);
    });
  }

  /* ========================================================================
     6. FAQ ACCORDION
     ======================================================================== */
  function initFaqAccordion() {
    const faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach(item => {
      const trigger = item.querySelector('.faq-question-btn');
      const body = item.querySelector('.faq-answer');

      trigger?.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');

        faqItems.forEach(other => {
          other.classList.remove('open');
          const otherBody = other.querySelector('.faq-answer');
          const otherTrigger = other.querySelector('.faq-question-btn');
          if (otherBody) otherBody.style.maxHeight = null;
          if (otherTrigger) otherTrigger.setAttribute('aria-expanded', 'false');
        });

        if (!isOpen) {
          item.classList.add('open');
          trigger.setAttribute('aria-expanded', 'true');
          if (body) body.style.maxHeight = body.scrollHeight + 'px';
          trackEvent('faq_expanded', { question: trigger.textContent.trim() });
        }
      });
    });
  }

  /* ========================================================================
     7. PAGE-WIDE SCROLL REVEAL & ANIMATED STAT COUNTERS
     ======================================================================== */
  function initStatCounters() {
    const statEls = document.querySelectorAll('[data-count-to]');
    if (!statEls.length) return;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !('IntersectionObserver' in window)) return;

    function runCounter(el) {
      if (el.dataset.counted === '1') return;
      el.dataset.counted = '1';

      const target = parseInt(el.getAttribute('data-count-to'), 10);
      const suffix = el.getAttribute('data-count-suffix') || '';
      if (Number.isNaN(target)) return;

      const duration = 1250;
      const startTime = performance.now();

      function tick(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.max(1, Math.round(eased * target));
        el.textContent = current + suffix;

        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          el.textContent = target + suffix;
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
      { selector: '.delivery-split-grid .delivery-split-card', variant: '', stepMs: 80 },
      { selector: '.sage-pillars-grid .sage-pillar-item', variant: '', stepMs: 90 },
      { selector: '.syllabus-modules-grid .syllabus-module-card', variant: '', stepMs: 55 },
      { selector: '.assessment-pills-list .assessment-pill-item', variant: 'reveal-scale', stepMs: 65 },
      { selector: '.numbered-steps-list .numbered-step-item', variant: 'reveal-left', stepMs: 85 },
      { selector: '.asymmetric-collage-grid .collage-tile', variant: 'reveal-scale', stepMs: 100 },
      { selector: '.batches-hygge-grid .batch-hygge-card', variant: '', stepMs: 100 },
      { selector: '.faculty-arched-grid .faculty-arched-card', variant: 'reveal-scale', stepMs: 75 },
      { selector: '.scholarship-split-grid .eligibility-hygge-card', variant: '', stepMs: 100 },
      { selector: '.journey-hygge-grid .journey-hygge-step', variant: '', stepMs: 60 },
      { selector: '.faq-accordion-wrap .faq-item', variant: '', stepMs: 65 },
      { selector: '.footer-grid > *', variant: '', stepMs: 85 }
    ];

    staggerGroups.forEach(({ selector, variant, stepMs }) => {
      const items = document.querySelectorAll(selector);
      items.forEach((item, idx) => {
        item.classList.add('reveal-child');
        if (variant) item.classList.add(variant);
        item.style.transitionDelay = `${Math.min(idx, 7) * stepMs}ms`;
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
     INITIALIZATION
     ======================================================================== */
  function init() {
    captureAttribution();
    initNavigationAndScroll();
    initModals();
    initWizard();
    initEligibilityChecker();
    initCallbackForm();
    initFaqAccordion();
    initScrollReveal();
    initStatCounters();
    trackEvent('page_view_ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
