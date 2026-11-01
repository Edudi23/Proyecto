"use strict";

const form = document.querySelector("#registration-form");
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const consent = document.querySelector("#consent");
const togglePassword = document.querySelector("#toggle-password");
const consentError = document.querySelector("#consent-error");
const submitError = document.querySelector("#submit-error");

const touched = {
  email: false,
  password: false,
  consent: false,
  submitted: false,
};

const passwordRules = {
  length: value => value.length >= 12,
  case: value => /[a-z]/.test(value) && /[A-Z]/.test(value),
  number: value => /\d/.test(value),
  symbol: value => /[^A-Za-z0-9]/.test(value),
};

function emailIsValid() {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
}

function updatePasswordRules() {
  let valid = true;

  Object.entries(passwordRules).forEach(([name, test]) => {
    const passed = test(password.value);
    const item = document.querySelector(`[data-rule="${name}"]`);
    item.classList.toggle("passed", passed);
    item.querySelector("span").textContent = passed ? "✓" : "○";
    valid = valid && passed;
  });

  return valid;
}

function setFieldError(input, errorId, invalid) {
  const wrapper = input.closest(".input-wrap");
  const error = document.querySelector(`#${errorId}`);
  wrapper?.classList.toggle("invalid", invalid);
  input.setAttribute("aria-invalid", String(invalid));
  error.hidden = !invalid;
}

function validateEmail() {
  const valid = emailIsValid();
  const showError = (touched.email || touched.submitted) && !valid;
  setFieldError(email, "email-error", showError);
  return valid;
}

function validatePassword() {
  const valid = updatePasswordRules();
  const showError = (touched.password || touched.submitted) && !valid;
  setFieldError(password, "password-error", showError);
  return valid;
}

function validateConsent() {
  const showError = (touched.consent || touched.submitted) && !consent.checked;
  consentError.hidden = !showError;
  consent.closest(".consent").classList.toggle("invalid", showError);
  consent.setAttribute("aria-invalid", String(showError));
  return consent.checked;
}

function formIsValid() {
  return emailIsValid() && updatePasswordRules() && consent.checked;
}

function refreshSubmitError() {
  submitError.hidden = !touched.submitted || formIsValid();
}

email.addEventListener("input", () => {
  validateEmail();
  refreshSubmitError();
});

email.addEventListener("blur", () => {
  touched.email = true;
  validateEmail();
});

password.addEventListener("input", () => {
  validatePassword();
  refreshSubmitError();
});

password.addEventListener("blur", () => {
  touched.password = true;
  validatePassword();
});

consent.addEventListener("change", () => {
  touched.consent = true;
  validateConsent();
  refreshSubmitError();
});

togglePassword.addEventListener("click", () => {
  const showing = password.type === "text";
  password.type = showing ? "password" : "text";
  togglePassword.textContent = showing ? "Mostrar" : "Ocultar";
  togglePassword.setAttribute("aria-label", showing ? "Mostrar contraseña" : "Ocultar contraseña");
  password.focus();
});

form.addEventListener("submit", event => {
  event.preventDefault();
  touched.submitted = true;

  const emailValid = validateEmail();
  const passwordValid = validatePassword();
  const consentValid = validateConsent();

  refreshSubmitError();

  if (!emailValid || !passwordValid || !consentValid) {
    if (!emailValid) email.focus();
    else if (!passwordValid) password.focus();
    else consent.focus();
  }
});
