"use strict";

const dropdowns = document.querySelectorAll(".dropdown");
const btnCrearCuenta = document.querySelector("#btn-crear-cuenta");

dropdowns.forEach((dropdown) => {
  // 1. Buscamos el botón y el menú de ESTE dropdown
  const toggle = dropdown.querySelector(".dropdown-toggle");
  const menu = dropdown.querySelector(".dropdown-menu");

  // 2. Escuchamos el clic en SU botón
  toggle.addEventListener("click", () => {
    // Paso A: ¿este menú ya estaba abierto?
    const estabaAbierto = menu.classList.contains("open");

    // Paso B: cerramos TODOS los menús
    dropdowns.forEach((item) => {
      item.querySelector(".dropdown-menu").classList.remove("open");
    });

    // Paso C: si estaba cerrado, lo abrimos
    if (!estabaAbierto) {
      menu.classList.add("open");
    }
  });
});

btnCrearCuenta.addEventListener("click", () => {
  window.location.href = "./index.html";
});