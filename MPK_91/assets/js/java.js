// import { gsap } from "gsap";
// import { useGSAP } from "@gsap/react";
// import { ScrollTrigger } from "gsap/ScrollTrigger";
// gsap.registerPlugin(useGSAP, ScrollTrigger);

feather.replace();

const heroSection = document.querySelector(".hero .first");
const motionToggle = document.querySelector("#motion-toggle");
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");

if (heroSection && motionToggle) {
  motionToggle.addEventListener("click", () => {
    const isPaused = heroSection.classList.toggle("motion-paused");
    motionToggle.textContent = isPaused
      ? "Lanjutkan gerak latar"
      : "Jeda gerak latar";
  });

  reducedMotionPreference.addEventListener("change", () => {
    heroSection.classList.remove("motion-paused");
    motionToggle.textContent = "Jeda gerak latar";
  });
}

const navbarLink = document.querySelector(".navbar-link");
const menuButton = document.querySelector("#hamburger-menu");
const menuLabel = menuButton.querySelector(".menu-label");

const setMenuOpen = (isOpen) => {
  navbarLink.classList.toggle("active", isOpen);
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Tutup menu" : "Buka menu");
  menuLabel.textContent = isOpen ? "Tutup" : "Menu";
};

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

document.addEventListener("click", (event) => {
  if (!menuButton.contains(event.target) && !navbarLink.contains(event.target)) {
    setMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setMenuOpen(false);
    menuButton.focus();
  }
});

navbarLink.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenuOpen(false));
});

// navbar scroll
const navbar = document.querySelector(".navbar");
window.addEventListener("scroll", () => {
  navbar.classList.toggle("scrolled", window.scrollY > 10);
});
// aos

// gsap
