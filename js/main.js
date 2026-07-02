(() => {
  "use strict";

  const LANGUAGE_KEY = "amaanLanguage";
  const THEME_KEY = "amaanTheme";
  const PROGRESS_KEY = "amaanProgress";
  const CHECKLIST_KEY = "amaanChecklist";
  const COMPLETION_DATE_KEY = "amaanCompletionDate";
  const RESET_EVENT = "amaan:learning-reset";
  const moduleIds = ["module1", "module2", "module3", "module4"];
  const renderers = [];
  let language = "en";
  let theme = "dark";

  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const one = (selector, root = document) => root.querySelector(selector);
  const text = (en, ar) => (language === "ar" ? ar : en);

  function readThemePreference() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      let parsed = saved;
      try {
        parsed = JSON.parse(saved);
      } catch (error) {
        // Older or manual values may already be plain strings.
      }
      return parsed === "dark" || parsed === "light" ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function readStorage(key, fallback) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // The site still works when storage is blocked; progress simply will not persist.
    }
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      // Reset still updates the current page when storage is unavailable.
    }
  }

  function registerRenderer(renderer) {
    renderers.push(renderer);
  }

  function getPreferredTheme() {
    const saved = readThemePreference();
    if (saved) return saved;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(nextTheme, save = true) {
    theme = nextTheme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    all("[data-theme-toggle]").forEach((button) => {
      const labelKey = theme === "dark" ? "themeDarkLabel" : "themeLightLabel";
      const ariaKey = theme === "dark" ? "themeDarkAria" : "themeLightAria";
      const languageSuffix = language === "ar" ? "Ar" : "En";
      const label = button.dataset[`${labelKey}${languageSuffix}`] || theme;
      const aria = button.dataset[`${ariaKey}${languageSuffix}`] || label;
      const textTarget = one("[data-theme-toggle-text]", button);

      button.setAttribute("aria-pressed", String(theme === "dark"));
      button.setAttribute("aria-label", aria);
      if (textTarget) textTarget.textContent = label;
    });

    if (save) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (error) {
        // Theme still changes for the current page when storage is unavailable.
      }
    }
  }

  function initTheme() {
    all("[data-theme-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        applyTheme(theme === "dark" ? "light" : "dark");
        button.classList.remove("is-switching");
        void button.offsetWidth;
        button.classList.add("is-switching");
        button.addEventListener("animationend", () => {
          button.classList.remove("is-switching");
        }, { once: true });
      });
    });

    const mediaQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    if (mediaQuery) {
      mediaQuery.addEventListener("change", (event) => {
        if (!readThemePreference()) applyTheme(event.matches ? "dark" : "light", false);
      });
    }

    registerRenderer(() => applyTheme(theme, false));
    applyTheme(getPreferredTheme(), false);
  }

  function applyLanguage(nextLanguage, save = true) {
    language = nextLanguage === "ar" ? "ar" : "en";
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.body.dataset.lang = language;

    all("[data-i18n-en][data-i18n-ar]").forEach((element) => {
      element.textContent = element.dataset[language === "ar" ? "i18nAr" : "i18nEn"];
    });

    all("[data-placeholder-en][data-placeholder-ar]").forEach((element) => {
      element.placeholder = element.dataset[language === "ar" ? "placeholderAr" : "placeholderEn"];
    });

    all("[data-i18n-label-en][data-i18n-label-ar]").forEach((element) => {
      element.setAttribute("aria-label", element.dataset[language === "ar" ? "i18nLabelAr" : "i18nLabelEn"]);
    });

    all(".language-toggle").forEach((button) => {
      button.textContent = language === "ar" ? "English" : "عربي";
      button.setAttribute(
        "aria-label",
        language === "ar" ? "Switch language to English" : "تغيير اللغة إلى العربية"
      );
    });

    if (save) {
      writeStorage(LANGUAGE_KEY, language);
    }

    renderers.forEach((renderer) => renderer());
  }

  function initLanguage() {
    all(".language-toggle").forEach((button) => {
      button.addEventListener("click", () => {
        applyLanguage(language === "en" ? "ar" : "en");
        button.classList.remove("is-switching");
        void button.offsetWidth;
        button.classList.add("is-switching");
        button.addEventListener("animationend", () => {
          button.classList.remove("is-switching");
        }, { once: true });
      });
    });

    const saved = readStorage(LANGUAGE_KEY, "en");
    applyLanguage(saved, false);
  }

  function initMenu() {
    const button = one(".menu-toggle");
    const links = one(".nav-links");
    if (!button || !links) return;

    const closeMenu = () => {
      links.classList.remove("open");
      button.setAttribute("aria-expanded", "false");
    };

    button.addEventListener("click", () => {
      const open = !links.classList.contains("open");
      links.classList.toggle("open", open);
      button.setAttribute("aria-expanded", String(open));
    });

    all("a", links).forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
  }

  function getProgress() {
    const stored = readStorage(PROGRESS_KEY, {});
    if (Array.isArray(stored)) {
      return Object.fromEntries(moduleIds.map((id) => [id, stored.includes(id)]));
    }
    return Object.fromEntries(moduleIds.map((id) => [id, Boolean(stored[id])]));
  }

  function initProgress() {
    let progress = getProgress();
    let completionDate = readStorage(COMPLETION_DATE_KEY, null);

    const render = () => {
      const completed = moduleIds.filter((id) => progress[id]).length;
      const summary = one("[data-progress-summary]");
      const fill = one("[data-progress-fill]");

      if (summary) {
        summary.textContent = text(
          `${completed}/4 modules complete`,
          `${completed}/4 وحدات مكتملة`
        );
      }
      if (fill) fill.style.width = `${completed * 25}%`;

      all("[data-progress-pill]").forEach((pill) => {
        pill.classList.toggle("complete", Boolean(progress[pill.dataset.progressPill]));
      });

      all("[data-complete-module]").forEach((button) => {
        const complete = Boolean(progress[button.dataset.completeModule]);
        button.classList.toggle("is-complete", complete);
        button.setAttribute("aria-pressed", String(complete));
        button.textContent = complete
          ? text("Module completed", "تم إكمال الوحدة")
          : text("Mark this module complete", "علّم هذه الوحدة كمكتملة");
      });

      const certificate = one("[data-certificate]");
      const certificateStatus = one("[data-certificate-status]");
      const printButton = one("[data-print-certificate]");
      const certificateDate = one("[data-certificate-date]");
      const unlocked = completed === moduleIds.length;
      if (unlocked && !completionDate) {
        completionDate = new Date().toISOString();
        writeStorage(COMPLETION_DATE_KEY, completionDate);
      }
      if (certificate) certificate.classList.toggle("locked", !unlocked);
      if (certificateStatus) {
        certificateStatus.textContent = unlocked
          ? text("Unlocked. Your certificate is ready to print.", "تم فتح الشهادة. أصبحت جاهزة للطباعة.")
          : text("Finish all 4 modules to unlock your certificate.", "أكمل الوحدات الأربع لفتح شهادتك.");
      }
      if (printButton) {
        printButton.disabled = !unlocked;
        printButton.textContent = text("Print certificate", "اطبع الشهادة");
      }
      if (certificateDate) {
        certificateDate.textContent = completionDate
          ? new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", {
              year: "numeric",
              month: "long",
              day: "numeric"
            }).format(new Date(completionDate))
          : text("Pending completion", "بانتظار الإكمال");
      }
    };

    all("[data-complete-module]").forEach((button) => {
      button.addEventListener("click", () => {
        progress[button.dataset.completeModule] = true;
        writeStorage(PROGRESS_KEY, progress);
        render();
      });
    });

    const printButton = one("[data-print-certificate]");
    if (printButton) printButton.addEventListener("click", () => window.print());

    window.addEventListener(RESET_EVENT, () => {
      progress = Object.fromEntries(moduleIds.map((id) => [id, false]));
      completionDate = null;
      render();
    });

    registerRenderer(render);
  }

  function initProgressReset() {
    const trigger = one("[data-reset-progress]");
    const confirmation = one("[data-reset-confirmation]");
    const confirmButton = one("[data-confirm-reset]");
    const cancelButton = one("[data-cancel-reset]");
    const status = one("[data-reset-status]");
    if (!trigger || !confirmation || !confirmButton || !cancelButton) return;

    const closeConfirmation = () => {
      confirmation.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      trigger.focus();
    };

    trigger.addEventListener("click", () => {
      confirmation.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      if (status) status.hidden = true;
      confirmButton.focus();
    });

    cancelButton.addEventListener("click", closeConfirmation);
    confirmButton.addEventListener("click", () => {
      removeStorage(PROGRESS_KEY);
      removeStorage(CHECKLIST_KEY);
      removeStorage(COMPLETION_DATE_KEY);
      window.dispatchEvent(new Event(RESET_EVENT));
      closeConfirmation();
      if (status) status.hidden = false;
    });

    confirmation.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeConfirmation();
    });
  }

  function initCertificatePersonalization() {
    const input = one("[data-certificate-name]");
    const output = one("[data-certificate-name-output]");
    if (!input || !output) return;

    const render = () => {
      output.textContent = input.value.trim() || text("Your Name", "اسم المتعلم");
    };

    input.addEventListener("input", render);
    registerRenderer(render);
  }

  function initProfileSpotter() {
    const tool = one("[data-profile-tool]");
    if (!tool) return;

    const risks = all("[data-risk]", tool);
    const score = one("[data-profile-score]", tool);
    const status = one("[data-profile-status]", tool);
    const reset = one("[data-reset-profile]", tool);
    const selected = new Set();
    let message = null;

    const explanations = {
      birthday: ["A full birthday is often used in identity checks.", "تاريخ الميلاد الكامل يُستخدم كثيرا للتحقق من الهوية."],
      school: ["A school name reveals where Sara can regularly be found.", "اسم المدرسة يكشف مكان وجود سارة بشكل منتظم."],
      location: ["A live location tells strangers exactly where she is now.", "الموقع المباشر يخبر الغرباء بمكانها الآن بدقة."],
      phone: ["A public phone number invites scams and account-reset attempts.", "رقم الهاتف العام يفتح الباب للاحتيال ومحاولات استرداد الحساب."],
      family: ["A family name can answer a common security question.", "اسم العائلة قد يجيب عن سؤال أمان شائع."]
    };

    const render = () => {
      risks.forEach((button) => {
        const found = selected.has(button.dataset.risk);
        button.classList.toggle("found", found);
        button.setAttribute("aria-pressed", String(found));
      });
      if (score) score.textContent = `${selected.size}/5`;
      if (status) {
        if (message) {
          status.textContent = text(message[0], message[1]);
        } else if (selected.size === risks.length) {
          status.textContent = text(
            "Perfect: all five risky details are marked.",
            "ممتاز: تم تحديد التفاصيل الخطرة الخمس كلها."
          );
        } else {
          status.textContent = text(
            "Select the information that should not be public.",
            "اختر المعلومات التي يجب ألا تكون عامة."
          );
        }
      }
    };

    risks.forEach((button) => {
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => {
        const key = button.dataset.risk;
        if (selected.has(key)) {
          selected.delete(key);
          message = ["That detail is no longer marked.", "تم إلغاء تحديد هذه المعلومة."];
        } else {
          selected.add(key);
          message = explanations[key];
        }
        render();
      });
    });

    reset.addEventListener("click", () => {
      selected.clear();
      message = null;
      render();
    });

    registerRenderer(render);
  }

  function initPasswordChecker() {
    const input = one("[data-password-input]");
    if (!input) return;

    const panel = input.closest(".password-panel");
    const fill = one("[data-strength-fill]");
    const label = one("[data-strength-label]");
    const score = one("[data-password-score]");
    const tips = one("[data-password-tips]");
    const commonPasswords = new Set([
      "123456", "12345678", "123456789", "password", "password1", "qwerty",
      "qwerty123", "admin", "letmein", "welcome", "iloveyou", "abc123"
    ]);

    const evaluate = (password) => {
      const normalized = password.toLowerCase().replace(/\s+/g, "");
      const checks = {
        length: password.length >= 12,
        lower: /[a-z]/.test(password),
        upper: /[A-Z]/.test(password),
        number: /\d/.test(password),
        symbol: /[^A-Za-z0-9\s]/.test(password),
        common: password.length > 0 && !commonPasswords.has(normalized)
      };
      return { checks, passed: Object.values(checks).filter(Boolean).length };
    };

    const render = () => {
      const password = input.value;
      const { checks, passed } = evaluate(password);
      const empty = password.length === 0;
      const strength = empty ? "empty" : passed === 6 ? "strong" : passed >= 4 ? "medium" : "weak";
      const widths = { empty: 0, weak: 28, medium: 66, strong: 100 };
      const colors = { empty: "var(--coral)", weak: "var(--coral)", medium: "var(--amber)", strong: "var(--green)" };

      panel.dataset.strength = strength;
      fill.style.width = `${widths[strength]}%`;
      fill.style.backgroundColor = colors[strength];
      score.textContent = `${passed}/6`;

      all("[data-criterion]", panel).forEach((criterion) => {
        criterion.classList.toggle("met", Boolean(checks[criterion.dataset.criterion]));
      });

      if (empty) {
        label.textContent = text(
          "Type a password to test it. It stays on this device.",
          "اكتب كلمة مرور لاختبارها. ستبقى على هذا الجهاز."
        );
      } else {
        label.textContent = {
          weak: text("Weak", "ضعيفة"),
          medium: text("Medium", "متوسطة"),
          strong: text("Strong", "قوية")
        }[strength];
      }

      const suggestions = [];
      if (!checks.length) suggestions.push(text("Too short: use at least 12 characters.", "قصيرة جدا: استخدم 12 حرفا على الأقل."));
      if (!checks.lower) suggestions.push(text("Add a lowercase letter.", "أضف حرفا إنجليزيا صغيرا."));
      if (!checks.upper) suggestions.push(text("Add an uppercase letter.", "أضف حرفا إنجليزيا كبيرا."));
      if (!checks.number) suggestions.push(text("Add a number.", "أضف رقما."));
      if (!checks.symbol) suggestions.push(text("Add a symbol such as !, #, or @.", "أضف رمزا مثل ! أو # أو @."));
      if (!checks.common && !empty) suggestions.push(text("This is a commonly used password. Choose something less predictable.", "هذه كلمة مرور شائعة. اختر شيئا أقل قابلية للتخمين."));
      if (strength === "strong") suggestions.push(text("Strong mix. Keep it unique to one account.", "تركيبة قوية. استخدمها لحساب واحد فقط."));

      tips.replaceChildren();
      suggestions.forEach((suggestion) => {
        const item = document.createElement("li");
        item.textContent = suggestion;
        tips.append(item);
      });
    };

    input.addEventListener("input", render);
    registerRenderer(render);
  }

  function initAccountQuiz() {
    const tool = one("[data-account-quiz]");
    if (!tool) return;

    const profiles = all("[data-account-profile]", tool);
    const answers = new Map();

    const render = () => {
      let score = 0;

      profiles.forEach((profile) => {
        const state = answers.get(profile);
        const correctAnswer = profile.dataset.answer;
        const feedback = one("[data-profile-feedback]", profile);
        const answered = Boolean(state);

        if (state?.correct) score += 1;
        profile.classList.toggle("answered", answered);
        profile.classList.toggle("is-correct", Boolean(state?.correct));
        profile.classList.toggle("is-incorrect", answered && !state.correct);

        all("[data-account-answer]", profile).forEach((button) => {
          const value = button.dataset.accountAnswer;
          button.disabled = answered;
          button.setAttribute("aria-pressed", String(state?.choice === value));
          button.classList.toggle("correct", answered && value === correctAnswer);
          button.classList.toggle("incorrect", answered && state.choice === value && !state.correct);
        });

        if (feedback) {
          feedback.textContent = answered
            ? `${state.correct ? text("Correct. ", "إجابة صحيحة. ") : text("Not quite. ", "ليست الإجابة الصحيحة. ")}${profile.dataset[language === "ar" ? "explanationAr" : "explanationEn"]}`
            : text("Choose Real or Fake.", "اختر حقيقي أو مزيف.");
        }
      });

      one("[data-quiz-score]", tool).textContent = `${score}/${profiles.length}`;
      one("[data-quiz-count]", tool).textContent = `${answers.size}/${profiles.length}`;
    };

    profiles.forEach((profile) => {
      all("[data-account-answer]", profile).forEach((button) => {
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => {
          if (answers.has(profile)) return;
          const choice = button.dataset.accountAnswer;
          answers.set(profile, {
            choice,
            correct: choice === profile.dataset.answer
          });
          render();
        });
      });
    });

    one("[data-reset-account]", tool).addEventListener("click", () => {
      answers.clear();
      render();
    });
    registerRenderer(render);
  }

  function initPhishingSimulator() {
    const tool = one("[data-phishing-sim]");
    if (!tool) return;

    const messages = [
      {
        id: "delivery",
        avatar: "D",
        sender: ["Delivery Desk", "مكتب التوصيل"],
        channel: ["SMS · 09:42", "رسالة SMS · 09:42"],
        body: ["Your package could not be delivered. Confirm your address here: bit.ly/track-pkg-9921", "تعذر تسليم طردك. أكد عنوانك هنا: bit.ly/track-pkg-9921"],
        clues: [
          ["suspicious-link", true, "Suspicious link", "رابط مشبوه", "Short links can hide the real destination.", "الروابط القصيرة قد تخفي الوجهة الحقيقية."],
          ["personal-info", true, "Asks for personal info", "يطلب معلومات شخصية", "Confirming an address through a random link is risky.", "تأكيد العنوان عبر رابط عشوائي أمر خطر."],
          ["unknown-sender", true, "Unknown sender", "مرسل غير معروف", "The message gives no official company or order details.", "الرسالة لا تذكر شركة رسمية أو تفاصيل طلب واضحة."],
          ["too-good", false, "Too good to be true", "أفضل من أن يكون حقيقيا", "This scam is about delivery pressure, not a prize.", "هذه الخدعة تضغط بسبب التوصيل وليست جائزة."],
          ["bad-grammar", false, "Bad grammar", "لغة ركيكة", "The wording is plain; the hidden link is the stronger clue.", "الصياغة عادية؛ الرابط المخفي هو الإشارة الأهم."]
        ]
      },
      {
        id: "bank",
        avatar: "B",
        sender: ["Bank Security", "أمن البنك"],
        channel: ["Email · 11:08", "بريد · 11:08"],
        body: ["Your account has been compromised. Click to verify immediately: secure-login-confirm.net", "تم اختراق حسابك. اضغط للتحقق فورا: secure-login-confirm.net"],
        clues: [
          ["urgency", true, "Creates urgency", "يصنع استعجالا", "Scammers use panic so you click before checking.", "يستخدم المحتالون الخوف حتى تضغط قبل التحقق."],
          ["odd-domain", true, "Odd domain name", "نطاق غريب", "A real bank would use its official domain, not this generic one.", "البنك الحقيقي يستخدم نطاقه الرسمي وليس نطاقا عاما كهذا."],
          ["suspicious-link", true, "Suspicious link", "رابط مشبوه", "The safest move is opening the bank app yourself.", "الأكثر أمانا هو فتح تطبيق البنك بنفسك."],
          ["prize", false, "Prize offer", "عرض جائزة", "There is no prize here; the hook is fear.", "لا توجد جائزة هنا؛ الطعم هو الخوف."],
          ["friendly-chat", false, "Friendly casual chat", "دردشة ودية", "The tone is official-sounding, not casual.", "النبرة تبدو رسمية وليست ودية."]
        ]
      },
      {
        id: "prize",
        avatar: "P",
        sender: ["Prize Winner Team", "فريق الجوائز"],
        channel: ["DM · 14:20", "رسالة خاصة · 14:20"],
        body: ["Congratulations! You have been selected for a $500 prize. Claim now before it expires: prizes-winner.co", "مبروك! تم اختيارك لجائزة بقيمة 500 دولار. اطلبها الآن قبل انتهاء الوقت: prizes-winner.co"],
        clues: [
          ["too-good", true, "Too good to be true", "أفضل من أن يكون حقيقيا", "Unexpected money is a classic hook.", "المال المفاجئ طعم شائع جدا."],
          ["urgency", true, "Creates urgency", "يصنع استعجالا", "The deadline pushes you to act without checking.", "المهلة تدفعك للتصرف دون تحقق."],
          ["suspicious-link", true, "Suspicious link", "رابط مشبوه", "The claim link is not connected to a known organization.", "رابط الاستلام لا يرتبط بجهة معروفة."],
          ["asks-address", false, "Asks for home address", "يطلب عنوان المنزل", "This message has not asked for the address yet.", "هذه الرسالة لم تطلب العنوان بعد."],
          ["known-contact", false, "Known contact", "جهة معروفة", "Nothing proves this sender is someone you know.", "لا يوجد ما يثبت أن المرسل جهة تعرفها."]
        ]
      },
      {
        id: "impersonation",
        avatar: "M",
        sender: ["Maya?", "مايا؟"],
        channel: ["WhatsApp · now", "واتساب · الآن"],
        body: ["Hi it's me, I lost my phone. Can you send me your number and address so I can find you?", "مرحبا أنا مايا، ضاع هاتفي. هل ترسل رقمك وعنوانك حتى أجدك؟"],
        clues: [
          ["personal-info", true, "Asks for personal info", "يطلب معلومات شخصية", "A phone number plus address is private information.", "رقم الهاتف مع العنوان معلومات خاصة."],
          ["unknown-sender", true, "Unknown sender", "مرسل غير معروف", "The sender claims to be someone familiar but gives no proof.", "يدعي المرسل أنه شخص تعرفه لكنه لا يقدم دليلا."],
          ["unusual-request", true, "Unusual request", "طلب غير معتاد", "A real friend can verify through a voice note or another trusted contact.", "الصديق الحقيقي يمكنه التحقق برسالة صوتية أو جهة موثوقة."],
          ["suspicious-link", false, "Suspicious link", "رابط مشبوه", "There is no link in this message.", "لا يوجد رابط في هذه الرسالة."],
          ["prize", false, "Prize offer", "عرض جائزة", "This is impersonation, not a giveaway.", "هذه محاولة انتحال وليست جائزة."]
        ]
      }
    ];

    const totalCorrect = messages.reduce((sum, message) => sum + message.clues.filter((clue) => clue[1]).length, 0);
    let order = [];
    let index = 0;
    let selected = new Set();
    const results = new Map();

    const shuffle = () => {
      order = messages.map((_, messageIndex) => messageIndex);
      for (let i = order.length - 1; i > 0; i -= 1) {
        const swapIndex = Math.floor(Math.random() * (i + 1));
        [order[i], order[swapIndex]] = [order[swapIndex], order[i]];
      }
    };
    const currentMessage = () => messages[order[index]];
    const score = () => Array.from(results.values()).reduce((sum, result) => sum + result.found, 0);
    const setCopy = (selector, value) => {
      const target = one(selector, tool);
      if (target) target.textContent = value;
    };

    const renderFeedback = (message, result) => {
      const feedback = one("[data-phishing-feedback]", tool);
      feedback.replaceChildren();
      feedback.hidden = !result;
      if (!result) return;
      const list = document.createElement("ul");
      list.className = "phishing-feedback-list";
      message.clues.forEach((clue) => {
        const [id, correct, en, ar, explainEn, explainAr] = clue;
        const wasSelected = result.selected.includes(id);
        if (!correct && !wasSelected) return;
        const item = document.createElement("li");
        item.className = correct && wasSelected ? "correct" : correct ? "missed" : "incorrect";
        const label = correct && wasSelected ? text("Correct", "صحيح") : correct ? text("Missed", "لم تكتشفها") : text("Not a clue here", "ليست إشارة هنا");
        item.textContent = `${label}: ${text(en, ar)}. ${text(explainEn, explainAr)}`;
        list.append(item);
      });
      feedback.append(list);
    };

    const renderSummary = () => {
      const summary = one("[data-phishing-summary]", tool);
      const stage = one("[data-phishing-stage]", tool);
      const copy = one("[data-phishing-summary-copy]", tool);
      const found = score();
      const strong = found >= Math.ceil(totalCorrect * 0.75);
      stage.hidden = true;
      summary.hidden = false;
      copy.textContent = strong
        ? text(`You found ${found}/${totalCorrect} clues. Strong work: you slowed down, checked links, and noticed pressure tactics. Next time, keep verifying the sender before tapping.`, `اكتشفت ${found}/${totalCorrect} إشارة. عمل قوي: أبطأت وفحصت الروابط ولاحظت أساليب الضغط. في المرة القادمة استمر في التحقق من المرسل قبل الضغط.`)
        : text(`You found ${found}/${totalCorrect} clues. Watch especially for urgent wording, strange domains, and requests for personal information.`, `اكتشفت ${found}/${totalCorrect} إشارة. انتبه أكثر للعبارات العاجلة والنطاقات الغريبة وطلبات المعلومات الشخصية.`);
    };

    const render = () => {
      if (results.size === messages.length) {
        renderSummary();
        setCopy("[data-phishing-score]", `${score()}/${totalCorrect}`);
        return;
      }
      const message = currentMessage();
      const result = results.get(message.id);
      const revealed = Boolean(result);
      one("[data-phishing-stage]", tool).hidden = false;
      one("[data-phishing-summary]", tool).hidden = true;
      setCopy("[data-phishing-avatar]", message.avatar);
      setCopy("[data-phishing-sender]", text(message.sender[0], message.sender[1]));
      setCopy("[data-phishing-channel]", text(message.channel[0], message.channel[1]));
      setCopy("[data-phishing-body]", text(message.body[0], message.body[1]));
      setCopy("[data-phishing-score]", `${score()}/${totalCorrect}`);
      setCopy("[data-phishing-count]", `${index + 1}/${messages.length}`);

      const clueList = one("[data-phishing-clues]", tool);
      clueList.replaceChildren();
      message.clues.forEach((clue) => {
        const [id, correct, en, ar] = clue;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "clue-tag";
        button.textContent = text(en, ar);
        button.disabled = revealed;
        button.setAttribute("aria-pressed", String(selected.has(id)));
        button.classList.toggle("selected", selected.has(id));
        if (revealed) {
          const wasSelected = result.selected.includes(id);
          button.classList.toggle("correct", correct && wasSelected);
          button.classList.toggle("missed", correct && !wasSelected);
          button.classList.toggle("incorrect", !correct && wasSelected);
        }
        button.addEventListener("click", () => {
          if (revealed) return;
          if (selected.has(id)) selected.delete(id);
          else selected.add(id);
          render();
        });
        clueList.append(button);
      });

      renderFeedback(message, result);
      one("[data-phishing-check]", tool).disabled = revealed;
      const nextButton = one("[data-phishing-next]", tool);
      nextButton.disabled = !revealed;
      nextButton.textContent = index === messages.length - 1 ? text("Show summary", "اعرض الملخص") : text("Next message", "الرسالة التالية");
    };

    one("[data-phishing-check]", tool).addEventListener("click", () => {
      const message = currentMessage();
      if (results.has(message.id)) return;
      const selectedList = Array.from(selected);
      const found = message.clues.filter((clue) => clue[1] && selected.has(clue[0])).length;
      results.set(message.id, { selected: selectedList, found });
      render();
    });

    one("[data-phishing-next]", tool).addEventListener("click", () => {
      if (index < messages.length - 1) {
        index += 1;
        selected = new Set();
        render();
      } else {
        renderSummary();
      }
    });

    one("[data-phishing-reset]", tool).addEventListener("click", () => {
      shuffle();
      index = 0;
      selected = new Set();
      results.clear();
      render();
    });

    shuffle();
    render();
    registerRenderer(render);
  }

  function initEmailQuiz() {
    const tool = one("[data-email-quiz]");
    if (!tool) return;

    const questions = [
      {
        answer: "real", from: "security@mail.instagram.com",
        subject: ["New login from Chrome on Windows", "تسجيل دخول جديد من Chrome على Windows"],
        body: ["We noticed a new login. If this was not you, open Instagram directly and review your login activity.", "لاحظنا تسجيل دخول جديدا. إن لم تكن أنت، افتح Instagram مباشرة وراجع نشاط تسجيل الدخول."],
        explanation: ["Likely real: it tells you to open the app directly and asks for no password.", "غالبا حقيقية: تطلب فتح التطبيق مباشرة ولا تطلب كلمة مرور."]
      },
      {
        answer: "fake", from: "support-instagram@fast-recovery.click",
        subject: ["URGENT: account closes in 10 minutes", "عاجل: سيغلق حسابك خلال 10 دقائق"],
        body: ["Reply with your password and verification code now to keep your account.", "أرسل كلمة المرور ورمز التحقق الآن للحفاظ على حسابك."],
        explanation: ["Phishing: the sender domain is wrong and no support team should ask for your password or code.", "تصيد: نطاق المرسل خاطئ ولا ينبغي لأي دعم طلب كلمة المرور أو الرمز."]
      },
      {
        answer: "fake", from: "google-security@account-check.example",
        subject: ["Confirm your recovery payment", "أكد دفعة استرداد حسابك"],
        body: ["Pay a small fee through this link to unlock your mailbox.", "ادفع رسما صغيرا عبر هذا الرابط لفتح بريدك."],
        explanation: ["Phishing: account recovery does not require a surprise payment through an email link.", "تصيد: استرداد الحساب لا يتطلب دفعة مفاجئة عبر رابط بريد."]
      },
      {
        answer: "real", from: "no-reply@accounts.google.com",
        subject: ["Security alert", "تنبيه أمان"],
        body: ["A new device signed in. Review recent security activity by opening your Google Account.", "سجل جهاز جديد الدخول. راجع نشاط الأمان الأخير بفتح حساب Google مباشرة."],
        explanation: ["Likely real: the domain is official and the message directs you to your account without requesting secrets.", "غالبا حقيقية: النطاق رسمي والرسالة توجهك إلى حسابك دون طلب معلومات سرية."]
      }
    ];

    let index = 0;
    let quizScore = 0;
    let answered = false;
    let chosen = null;

    const render = () => {
      const question = questions[index];
      one("[data-email-from]", tool).textContent = question.from;
      one("[data-email-subject]", tool).textContent = text(question.subject[0], question.subject[1]);
      one("[data-email-body]", tool).textContent = text(question.body[0], question.body[1]);
      one("[data-email-count]", tool).textContent = `${index + 1}/${questions.length}`;
      one("[data-email-score]", tool).textContent = `${quizScore}/${questions.length}`;
      one("[data-email-feedback]", tool).textContent = answered
        ? text(question.explanation[0], question.explanation[1])
        : text("Decide whether the email is real or phishing.", "حدد هل الرسالة حقيقية أم تصيد.");

      all("[data-email-answer]", tool).forEach((button) => {
        const value = button.dataset.emailAnswer;
        button.classList.toggle("correct", answered && value === question.answer);
        button.classList.toggle("incorrect", answered && value === chosen && chosen !== question.answer);
        button.disabled = answered;
      });
      one("[data-next-email]", tool).disabled = !answered;
    };

    all("[data-email-answer]", tool).forEach((button) => {
      button.addEventListener("click", () => {
        if (answered) return;
        chosen = button.dataset.emailAnswer;
        answered = true;
        if (chosen === questions[index].answer) quizScore += 1;
        render();
      });
    });
    one("[data-next-email]", tool).addEventListener("click", () => {
      if (!answered) return;
      index = (index + 1) % questions.length;
      answered = false;
      chosen = null;
      render();
    });
    one("[data-reset-email]", tool).addEventListener("click", () => {
      index = 0;
      quizScore = 0;
      answered = false;
      chosen = null;
      render();
    });
    registerRenderer(render);
  }

  function initChecklist() {
    const items = all("[data-check-item]");
    if (!items.length) return;
    let checked = readStorage(CHECKLIST_KEY, {});

    items.forEach((item) => {
      item.checked = Boolean(checked[item.dataset.checkItem]);
      item.addEventListener("change", () => {
        checked[item.dataset.checkItem] = item.checked;
        writeStorage(CHECKLIST_KEY, checked);
      });
    });

    window.addEventListener(RESET_EVENT, () => {
      checked = {};
      items.forEach((item) => {
        item.checked = false;
      });
    });
  }

  function initInstallPrompt() {
    const installButtons = all("[data-install-app]");
    if (!installButtons.length) return;

    let deferredPrompt = null;
    const setVisible = (visible) => {
      installButtons.forEach((button) => {
        button.hidden = !visible;
        button.disabled = !visible;
      });
    };

    setVisible(false);

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredPrompt = event;
      setVisible(true);
    });

    installButtons.forEach((button) => {
      button.addEventListener("click", async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try {
          await deferredPrompt.userChoice;
        } catch (error) {
          // Browsers differ here; hiding the prompt keeps the UI honest.
        }
        deferredPrompt = null;
        setVisible(false);
      });
    });

    window.addEventListener("appinstalled", () => {
      deferredPrompt = null;
      setVisible(false);
    });
  }


  function initServiceWorker() {
    if (location.protocol !== "file:") {
      if ("serviceWorker" in navigator) {
        window.addEventListener("load", () => {
          navigator.serviceWorker.register("sw.js", {
            scope: "/amaan-cybersecurity/"
          }).catch(() => {
            // The site remains fully usable if a host blocks service workers.
          });
        });
      }
    }
  }

  function init() {
    initMenu();
    initTheme();
    initProgress();
    initCertificatePersonalization();
    initProfileSpotter();
    initPasswordChecker();
    initAccountQuiz();
    initPhishingSimulator();
    initEmailQuiz();
    initChecklist();
    initProgressReset();
    initInstallPrompt();
    initServiceWorker();
    initLanguage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
