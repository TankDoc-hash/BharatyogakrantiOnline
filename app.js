/**
 * Akshar Yoga Kendraa Free 45-Day Online 200-Hour TTC Scholarship Program (India)
 * Interactive Mechanics, Form Validation & Admissions Routing
 */

(function () {
  'use strict';

  const CONFIG = {
    whatsappNumber: '918971700394',
    programName: 'Free 45-Day Online 200-Hour Yoga TTC Scholarship',
    tracks: {
      'need-based': 'Need-Based Free Tuition Waiver (Income <= ₹3,00,000 / Verified Need)',
      'merit-service': 'Community & Service Merit Track',
      'full-time-educator': 'Aspiring Full-Time Yoga Educator Track',
      'help-choose': 'Assess Best Track With Scholarship Committee'
    }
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
        const pct = (scrollY / docHeight) * 100;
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

  function syncTrackCardSelection() {
    document.querySelectorAll('input[name="scholarship-track"]').forEach(radio => {
      const card = radio.closest('.option-radio-card');
      if (card) {
        card.classList.toggle('selected', radio.checked);
      }
    });
  }

  function initModals() {
    document.querySelectorAll('.trigger-apply-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        const trackKey = btn.getAttribute('data-track') || 'need-based';
        const radioInput = document.querySelector(`input[name="scholarship-track"][value="${trackKey}"]`);
        if (radioInput) {
          radioInput.checked = true;
          syncTrackCardSelection();
        }

        resetWizard();
        openModal('modal-application');
        trackEvent('scholarship_modal_opened', { track: trackKey });
      });
    });

    document.querySelectorAll('.trigger-admissions-modal').forEach(btn => {
      btn.addEventListener('click', () => {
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

    document.querySelectorAll('input[name="scholarship-track"]').forEach(radio => {
      radio.addEventListener('change', syncTrackCardSelection);
    });
  }

  const step1Panel = document.getElementById('form-step-1');
  const step2Panel = document.getElementById('form-step-2');
  const successPanel = document.getElementById('application-success-view');
  const ind1 = document.getElementById('indicator-step-1');
  const ind2 = document.getElementById('indicator-step-2');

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

    const parent = inputEl.closest('.form-group') || inputEl.parentElement;
    if (parent) {
      parent.appendChild(errorMsg);
    } else {
      inputEl.insertAdjacentElement('afterend', errorMsg);
    }
    inputEl.focus();
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

  function resetWizard() {
    clearValidationErrors(document.getElementById('application-wizard-form'));
    if (step1Panel) step1Panel.style.display = 'block';
    if (step2Panel) step2Panel.style.display = 'none';
    if (successPanel) successPanel.style.display = 'none';
    ind1?.classList.add('active');
    ind1?.classList.remove('completed');
    ind2?.classList.remove('active');
    ind2?.classList.remove('completed');
  }

  function initWizard() {
    const wizardForm = document.getElementById('application-wizard-form');
    const nextBtn = document.getElementById('btn-step-1-next');
    const backBtn = document.getElementById('btn-step-2-back');

    nextBtn?.addEventListener('click', () => {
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
      if (Number.isNaN(ageNum) || ageNum < 18 || ageNum > 90) {
        showInlineError(ageEl, 'Applicants must be at least 18 years old.');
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
      ind1?.classList.remove('active');
      ind1?.classList.add('completed');
      ind2?.classList.add('active');
      trackEvent('scholarship_step_1_completed', { education });
    });

    backBtn?.addEventListener('click', () => {
      clearValidationErrors(step2Panel);
      step2Panel.style.display = 'none';
      step1Panel.style.display = 'block';
      ind2?.classList.remove('active');
      ind1?.classList.remove('completed');
      ind1?.classList.add('active');
    });

    wizardForm?.addEventListener('submit', e => {
      e.preventDefault();
      clearValidationErrors(step2Panel);

      const motivationEl = document.getElementById('app-motivation');
      const commitmentEl = document.getElementById('app-commitment');
      const motivation = motivationEl.value.trim();

      if (!motivation || motivation.length < 8) {
        showInlineError(motivationEl, 'Please share a brief note on why you are applying for this scholarship.');
        return;
      }
      if (!commitmentEl.checked) {
        showInlineError(commitmentEl, 'Please confirm the eligibility and 85% live attendance commitment.');
        return;
      }

      const name = document.getElementById('app-name').value.trim();
      const email = document.getElementById('app-email').value.trim();
      const phoneCode = document.getElementById('app-phone-code')?.value || '';
      const phone = phoneCode + ' ' + document.getElementById('app-phone').value.trim();
      const age = document.getElementById('app-age').value.trim();
      const education = document.getElementById('app-education').value.trim();
      const country = document.getElementById('app-country').value.trim();
      const selectedTrackEl = document.querySelector('input[name="scholarship-track"]:checked');
      const trackVal = selectedTrackEl ? selectedTrackEl.value : 'need-based';
      const batch = document.getElementById('app-batch').value;
      const income = document.getElementById('app-income').value;
      const experience = document.getElementById('app-experience').value;

      const leadData = {
        id: 'SCH-' + Date.now().toString(36).toUpperCase(),
        program: CONFIG.programName,
        name,
        email,
        phone,
        age,
        education,
        country,
        track: trackVal,
        batch,
        income,
        experience,
        motivation,
        utm: getAttributionData(),
        submittedAt: new Date().toISOString()
      };

      const savedApps = JSON.parse(localStorage.getItem('ay_applications') || '[]');
      savedApps.push(leadData);
      localStorage.setItem('ay_applications', JSON.stringify(savedApps));

      const trackLabel = CONFIG.tracks[trackVal] || trackVal;
      const waMessage =
        `Namaste Akshar Yoga Kendraa Scholarship Desk!%0A%0A` +
        `I have submitted my Free 45-Day Online 200-Hour TTC Scholarship Application:%0A` +
        `• Reference: ${encodeURIComponent(leadData.id)}%0A` +
        `• Name: ${encodeURIComponent(name)}%0A` +
        `• Age / Education: ${encodeURIComponent(age)} yrs | ${encodeURIComponent(education)}%0A` +
        `• Email: ${encodeURIComponent(email)}%0A` +
        `• Location: ${encodeURIComponent(country)}%0A` +
        `• Track: ${encodeURIComponent(trackLabel)}%0A` +
        `• Income Bracket: ${encodeURIComponent(income)}%0A` +
        `• Preferred Daily Batch: ${encodeURIComponent(batch)}%0A` +
        `• Yoga Background: ${encodeURIComponent(experience)}%0A` +
        `• Purpose: ${encodeURIComponent(motivation)}%0A%0A` +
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

      step2Panel.style.display = 'none';
      successPanel.style.display = 'block';
      ind2?.classList.remove('active');
      ind2?.classList.add('completed');
      trackEvent('scholarship_application_submitted', { track: trackVal, batch, income });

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
     5. SCHOLARSHIP ELIGIBILITY CALLBACK FORM
     ======================================================================== */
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
     7. SCROLL REVEAL OBSERVER
     ======================================================================== */
  function initScrollReveal() {
    const revealEls = document.querySelectorAll('.reveal-on-scroll');
    if (!revealEls.length) return;

    if (!('IntersectionObserver' in window)) {
      revealEls.forEach(el => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -30px 0px'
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
    initCallbackForm();
    initFaqAccordion();
    initScrollReveal();
    trackEvent('page_view_ready');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
