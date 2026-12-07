"use strict";

const form = document.querySelector("#registration-form");
const email = document.querySelector("#email");
const password = document.querySelector("#password");
const company = document.querySelector("#company");
const taxId = document.querySelector("#tax-id");
const consent = document.querySelector("#consent");
const togglePassword = document.querySelector("#toggle-password");
const emailError = document.querySelector("#email-error");
const passwordError = document.querySelector("#password-error");
const companyError = document.querySelector("#company-error");
const taxIdError = document.querySelector("#tax-id-error");
const consentError = document.querySelector("#consent-error");
const submitError = document.querySelector("#submit-error");
const registrationNotice = document.querySelector("#registration-notice");

const touched = {
  email: false,
  password: false,
  company: false,
  taxId: false,
  consent: false,
  submitted: false,
};

const passwordRules = {
  length: value => value.length >= 12,
  case: value => /[a-z]/.test(value) && /[A-Z]/.test(value),
  number: value => /\d/.test(value),
  symbol: value => /[^A-Za-z0-9]/.test(value),
};

const emailErrors = {
  required: "Ingresa tu correo electrónico.",
  spaces: "El correo electrónico no puede contener espacios.",
  length: "El correo electrónico es demasiado largo.",
  missingAt: "El correo electrónico debe incluir el símbolo @.",
  multipleAt: "El correo electrónico debe contener un solo símbolo @.",
  incompleteLocal: "Completa la parte del correo antes del símbolo @.",
  incompleteDomain: "Completa el dominio después del símbolo @.",
  invalidLocal: "Revisa la parte del correo antes del símbolo @.",
  invalidDomain: "Revisa el dominio del correo electrónico.",
  missingCom: "El correo electrónico debe terminar en .com.",
};

function getEmailError(value = email.value) {
  if (value.trim().length === 0) return emailErrors.required;
  if (value !== value.trim()) return emailErrors.spaces;
  if (/\s/.test(value)) return emailErrors.spaces;
  if (value.length > 254) return emailErrors.length;

  const atCount = (value.match(/@/g) || []).length;
  if (atCount === 0) return emailErrors.missingAt;
  if (atCount > 1) return emailErrors.multipleAt;

  const separatorIndex = value.indexOf("@");
  const localPart = value.slice(0, separatorIndex);
  const domain = value.slice(separatorIndex + 1);

  if (!localPart) return emailErrors.incompleteLocal;
  if (!domain) return emailErrors.incompleteDomain;
  if (localPart.length > 64) return emailErrors.invalidLocal;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(localPart)) return emailErrors.invalidLocal;
  if (localPart.startsWith(".") || localPart.endsWith(".") || localPart.includes("..")) {
    return emailErrors.invalidLocal;
  }

  const labels = domain.toLowerCase().split(".");
  if (labels.length < 2) return emailErrors.missingCom;
  if (labels.at(-1) !== "com") return emailErrors.missingCom;
  if (labels.some(label => label.length === 0 || label.length > 63)) return emailErrors.invalidDomain;
  if (labels.some(label => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label))) {
    return emailErrors.invalidDomain;
  }

  return "";
}

function emailIsValid() {
  return getEmailError(email.value) === "";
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

function setFieldError(input, errorElement, invalid) {
  const wrapper = input.closest(".input-wrap");
  wrapper?.classList.toggle("invalid", invalid);
  input.setAttribute("aria-invalid", String(invalid));
  errorElement.hidden = !invalid;
}

function validateEmail() {
  const valid = emailIsValid();
  const showError = (touched.email || touched.submitted) && !valid;
  setFieldError(email, emailError, showError);
  emailError.textContent = showError ? getEmailError() : "";
  return valid;
}

function validatePassword() {
  const valid = updatePasswordRules();
  const showError = (touched.password || touched.submitted) && !valid;
  setFieldError(password, passwordError, showError);
  return valid;
}

function validateCompany() {
  const valid = company.value.length <= 150;
  const showError = (touched.company || touched.submitted) && !valid;
  setFieldError(company, companyError, showError);
  return valid;
}

function sanitizeTaxId() {
  const normalized = taxId.value.replace(/[^0-9-]/g, "").replace(/^-+/, "");
  const firstHyphen = normalized.indexOf("-");

  if (firstHyphen === -1) {
    taxId.value = normalized;
    return;
  }

  const digitsBeforeHyphen = normalized.slice(0, firstHyphen).replace(/-/g, "");
  const verificationDigit = normalized.slice(firstHyphen + 1).replace(/[^0-9]/g, "");
  taxId.value = digitsBeforeHyphen ? `${digitsBeforeHyphen}-${verificationDigit}` : "";
}

function taxIdIsValid() {
  return taxId.value === "" || /^[0-9]+(?:-[0-9])?$/.test(taxId.value);
}

function validateTaxId() {
  const valid = taxIdIsValid();
  const showError = (touched.taxId || touched.submitted) && !valid;
  setFieldError(taxId, taxIdError, showError);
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
  return emailIsValid() && updatePasswordRules() && validateCompany() && taxIdIsValid() && consent.checked;
}

function refreshSubmitError() {
  submitError.hidden = !touched.submitted || formIsValid();
}

email.addEventListener("input", () => {
  touched.email = true;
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

company.addEventListener("input", () => {
  touched.company = true;
  validateCompany();
  refreshSubmitError();
});

company.addEventListener("blur", () => {
  touched.company = true;
  validateCompany();
});

taxId.addEventListener("input", () => {
  sanitizeTaxId();
  touched.taxId = true;
  validateTaxId();
  refreshSubmitError();
});

taxId.addEventListener("blur", () => {
  sanitizeTaxId();
  touched.taxId = true;
  validateTaxId();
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
  const companyValid = validateCompany();
  const taxIdValid = validateTaxId();
  const consentValid = validateConsent();

  refreshSubmitError();

  if (!emailValid || !passwordValid || !companyValid || !taxIdValid || !consentValid) {
    if (!emailValid) email.focus();
    else if (!passwordValid) password.focus();
    else if (!companyValid) company.focus();
    else if (!taxIdValid) taxId.focus();
    else consent.focus();
    return;
  }

  registrationNotice.textContent = "Registro no disponible: este formulario no envía ni guarda tus datos.";
});
