/**
 * Akshar Yoga Kendraa | Bharat Yoga Kranti
 * Navigation, Modal, Multi-Step Scholarship Application (Zoho CRM v8.0) & Scroll Animations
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
     2. SCHOLARSHIP APPLICATION WIZARD (Works in Modal & Standalone apply.html)
     ======================================================================== */
  const wizardControllers = new WeakMap();

  function initScholarshipForm(formEl) {
    if (!formEl) return;
    const container = formEl.closest('.modal-window, .apply-card') || formEl.parentElement;
    const panels = Array.from(formEl.querySelectorAll('[data-step-panel]'));
    const indicators = Array.from(container.querySelectorAll('[data-step-indicator]'));
    const errorBanner = formEl.querySelector('[data-submit-error]');
    const refBox = formEl.querySelector('[data-application-id-box]');
    const refValueEl = formEl.querySelector('[data-application-id]');
    const copyRefBtn = formEl.querySelector('[data-action="copy-ref"]');
    const mobileInput = formEl.querySelector('input[name="mobile"]');
    const whatsappInput = formEl.querySelector('input[name="whatsapp"]');
    const sameAsMobileCheckbox = formEl.querySelector('[data-same-as-mobile]');
    let currentStep = 0;
    let isSubmitting = false;

    function validatePhoneField(inputEl, label, isRequired) {
      if (!inputEl) return;
      const val = inputEl.value.trim();
      if (!val) {
        inputEl.setCustomValidity(isRequired ? `${label} is required.` : '');
        return;
      }
      if (!/^\d{10}$/.test(val)) {
        inputEl.setCustomValidity(`${label} must be exactly 10 digits.`);
        return;
      }
      inputEl.setCustomValidity('');
    }

    if (mobileInput) {
      validatePhoneField(mobileInput, 'Mobile number', true);
      mobileInput.addEventListener('input', () => {
        validatePhoneField(mobileInput, 'Mobile number', true);
      });
    }

    if (whatsappInput) {
      validatePhoneField(whatsappInput, 'WhatsApp number', false);
      whatsappInput.addEventListener('input', () => {
        validatePhoneField(whatsappInput, 'WhatsApp number', false);
      });
    }

    // Auto-populate WhatsApp number when "Same as mobile number" is checked
    if (mobileInput && whatsappInput && sameAsMobileCheckbox) {
      sameAsMobileCheckbox.addEventListener('change', () => {
        if (sameAsMobileCheckbox.checked) {
          whatsappInput.value = mobileInput.value;
          validatePhoneField(whatsappInput, 'WhatsApp number', false);
          if (whatsappInput.checkValidity()) {
            whatsappInput.classList.remove('input-error');
          }
        } else {
          whatsappInput.focus();
        }
      });

      mobileInput.addEventListener('input', () => {
        if (sameAsMobileCheckbox.checked) {
          whatsappInput.value = mobileInput.value;
          validatePhoneField(whatsappInput, 'WhatsApp number', false);
          if (whatsappInput.checkValidity()) {
            whatsappInput.classList.remove('input-error');
          }
        }
      });

      whatsappInput.addEventListener('input', () => {
        if (sameAsMobileCheckbox.checked && whatsappInput.value !== mobileInput.value) {
          sameAsMobileCheckbox.checked = false;
        }
      });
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

    function collectPayload() {
      const formData = new FormData(formEl);
      const urlParams = new URLSearchParams(window.location.search);
      return {
        fullName: String(formData.get('fullName') || '').trim(),
        dob: String(formData.get('dob') || '').trim(),
        gender: String(formData.get('gender') || '').trim(),
        mobile: String(formData.get('mobile') || '').trim(),
        whatsapp: String(formData.get('whatsapp') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        state: String(formData.get('state') || '').trim(),
        city: String(formData.get('city') || '').trim(),
        pinCode: String(formData.get('pinCode') || '').trim(),
        qualification: String(formData.get('qualification') || '').trim(),
        occupation: String(formData.get('occupation') || '').trim(),
        income: String(formData.get('income') || '').trim(),
        experience: String(formData.get('experience') || '').trim(),
        whyScholarship: String(formData.get('whyScholarship') || '').trim(),
        whyTeacher: String(formData.get('whyTeacher') || '').trim(),
        preferredBatch: String(formData.get('preferredBatch') || '').trim(),
        timeSlot: String(formData.get('timeSlot') || '').trim(),
        declAccurate: formData.get('declAccurate') === 'on',
        declComplete: formData.get('declComplete') === 'on',
        declDiscipline: formData.get('declDiscipline') === 'on',
        declSelection: formData.get('declSelection') === 'on',
        declConsent: formData.get('declConsent') === 'on',
        utm_source: urlParams.get('utm_source') || '',
        utm_medium: urlParams.get('utm_medium') || '',
        utm_campaign: urlParams.get('utm_campaign') || '',
        utm_content: urlParams.get('utm_content') || '',
        utm_term: urlParams.get('utm_term') || '',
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

    function validateCurrentStep() {
      const panel = panels[currentStep];
      if (!panel) return true;
      clearFieldErrors(panel);

      const fields = panel.querySelectorAll('input, select, textarea');
      for (const field of fields) {
        if (!field.checkValidity()) {
          field.classList.add('input-error');
          field.reportValidity();
          return false;
        }
      }
      return true;
    }

    function resetForm(shouldScroll = false) {
      formEl.reset();
      validatePhoneField(mobileInput, 'Mobile number', true);
      validatePhoneField(whatsappInput, 'WhatsApp number', false);
      panels.forEach(clearFieldErrors);
      clearError();
      if (refValueEl) refValueEl.textContent = '';
      if (refBox) refBox.hidden = true;
      if (copyRefBtn) copyRefBtn.textContent = 'COPY REFERENCE NUMBER';
      showStep(0, shouldScroll);
    }

    async function handleApplicationSubmit(submitBtn) {
      if (isSubmitting) return;
      clearError();
      if (!validateCurrentStep()) return;

      isSubmitting = true;
      const originalLabel = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'SUBMITTING...';

      try {
        const payload = collectPayload();
        const res = await fetch('/api/scholarship/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.ok || !data.applicationId) {
          showError(
            data.error ||
              'Unable to submit your application right now. Please try again in a moment.'
          );
          return;
        }

        if (refValueEl) refValueEl.textContent = data.applicationId;
        if (refBox) refBox.hidden = false;
        trackEvent('generate_lead', {
          application_id: data.applicationId,
          preferred_batch: payload.preferredBatch,
          time_slot: payload.timeSlot,
          website_bucket: 'Bharatyogakrantionline',
        });
        if (typeof window.refreshSubmissionCount === 'function') {
          window.refreshSubmissionCount();
        }
        showStep(currentStep + 1, true);
      } catch (_err) {
        showError(
          'Network error while submitting your application. Please check your internet connection and try again.'
        );
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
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
        if (!validateCurrentStep()) return;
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
    wizardControllers.set(formEl, { resetForm, showStep });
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
        if (modalForm) {
          wizardControllers.get(modalForm)?.resetForm(false);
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
      const target = Math.max(BASE_COUNT, parseInt(String(targetRaw), 10) || BASE_COUNT);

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
