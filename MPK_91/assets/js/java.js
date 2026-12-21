import { gsap } from "./vendors/node_modules/gsap/index.js";
import { ScrollTrigger } from "./vendors/node_modules/gsap/ScrollTrigger.js";

gsap.registerPlugin(ScrollTrigger);

feather.replace();

const heroSection = document.querySelector(".hero .first");
const motionToggle = document.querySelector("#motion-toggle");
const reducedMotionPreference = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
);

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

  if (menuLabel) {
    menuLabel.textContent = isOpen ? "Tutup" : "Menu";
  }
};

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

document.addEventListener("click", (event) => {
  if (
    !menuButton.contains(event.target) &&
    !navbarLink.contains(event.target)
  ) {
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
// galeri bergerak mengikuti scroll pada layar lebar; layar sentuh dan reduced motion memakai gulir horizontal biasa.
const activityGallery = document.querySelector(".activity-gallery");

if (activityGallery) {
  const galleryViewport = activityGallery.querySelector(
    ".activity-gallery__viewport",
  );
  const galleryTrack = activityGallery.querySelector(
    ".activity-gallery__track",
  );
  const galleryMotion = gsap.matchMedia();

  galleryMotion.add(
    "(min-width: 900px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)",
    () => {
      const getTravelDistance = () =>
        Math.max(0, galleryTrack.scrollWidth - galleryViewport.clientWidth);

      if (getTravelDistance() === 0) {
        return;
      }

      activityGallery.classList.add("activity-gallery--animated");

      const galleryTween = gsap.to(galleryTrack, {
        x: () => -getTravelDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: activityGallery,
          start: "top top",
          end: () => `+=${getTravelDistance()}`,
          pin: true,
          pinSpacing: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });

      return () => {
        activityGallery.classList.remove("activity-gallery--animated");
        galleryTween.kill();
        gsap.set(galleryTrack, { clearProps: "transform" });
      };
    },
  );
}
