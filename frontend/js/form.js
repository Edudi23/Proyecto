"use strict";
const form = document.querySelector("#registration-form");
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const consent = document.querySelector("#consent");
const togglePassword = document.querySelector("#toggle-password");
const consentError = document.querySelector("#consent-error");
const submitError = document.querySelector("#submit-error");
const fieldState = {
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
function emailIsValid() {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
}
function setFieldError(input, errorId, invalid) {
  const error = document.querySelector(`#${errorId}`);
  input.closest(".input-wrap")?.classList.toggle("invalid", invalid);
  input.setAttribute("aria-invalid", String(invalid));
  if (error) {
    error.hidden = !invalid;
  }
}
function validateEmail() {
  const invalid = !emailIsValid();
  setFieldError(email, "email-error", fieldState.submitted || fieldState.email ? invalid : false);
  return !invalid;
}
function validatePassword() {
  const invalid = !updatePasswordRules();
  setFieldError(password, "password-error", fieldState.submitted || fieldState.password ? invalid : false);
  return !invalid;
}
function validateConsent() {
  const shouldShow = fieldState.submitted || fieldState.consent;
  consentError.hidden = !(shouldShow && !consent.checked);
  consent.closest(".consent").classList.toggle("invalid", shouldShow && !consent.checked);
  return consent.checked;
}
function formIsValid() {
  return emailIsValid() && updatePasswordRules() && consent.checked;
}
function refreshSubmitError() {
  submitError.hidden = !fieldState.submitted || formIsValid();
}
email.addEventListener("input", () => {
  validateEmail();
  refreshSubmitError();
});
email.addEventListener("blur", () => {
  fieldState.email = true;
  validateEmail(true);
});
password.addEventListener("input", () => {
  validatePassword();
  refreshSubmitError();
});
password.addEventListener("blur", () => {
  fieldState.password = true;
  validatePassword(true);
});
consent.addEventListener("change", () => {
  fieldState.consent = true;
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
  fieldState.submitted = true;

  const emailValid = validateEmail(true);
  const passwordValid = validatePassword(true);
  const consentValid = validateConsent(true);
  const valid = emailValid && passwordValid && consentValid;

  submitError.hidden = valid;

  if (!valid) {
    if (!emailValid) email.focus();
    else if (!passwordValid) password.focus();
    else consent.focus();
  }
});
