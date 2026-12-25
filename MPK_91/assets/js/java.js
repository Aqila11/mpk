import { gsap } from "./vendors/node_modules/gsap/index.js";
import { ScrollTrigger } from "./vendors/node_modules/gsap/ScrollTrigger.js";

gsap.registerPlugin(ScrollTrigger);

feather.replace();

// fade section besar saat masuk viewport
const fadeSections = document.querySelectorAll("[data-fade]");

if (fadeSections.length) {
  const fadeObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
  );

  fadeSections.forEach((section) => fadeObserver.observe(section));
}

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

let isPageScrollLocked = false;
let lockedScrollY = 0;

const lockPageScroll = () => {
  if (isPageScrollLocked) return;

  lockedScrollY = window.scrollY;
  isPageScrollLocked = true;
  document.documentElement.style.overflow = "hidden";
  document.body.style.position = "fixed";
  document.body.style.top = `-${lockedScrollY}px`;
  document.body.style.left = "0";
  document.body.style.right = "0";
  document.body.style.width = "100%";
};

const unlockPageScroll = () => {
  if (!isPageScrollLocked) return;

  isPageScrollLocked = false;
  document.documentElement.style.overflow = "";
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.left = "";
  document.body.style.right = "";
  document.body.style.width = "";
  window.scrollTo(0, lockedScrollY);
};

const setMenuOpen = (isOpen) => {
  navbarLink.classList.toggle("active", isOpen);
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Tutup menu" : "Buka menu");

  if (isOpen) {
    lockPageScroll();
  } else {
    unlockPageScroll();
  }

  if (menuLabel) {
    menuLabel.textContent = isOpen ? "Tutup" : "Menu";
  }
};

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

window.addEventListener("resize", () => {
  if (
    window.innerWidth > 768 &&
    menuButton.getAttribute("aria-expanded") === "true"
  ) {
    setMenuOpen(false);
  }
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
  if (
    event.key === "Escape" &&
    menuButton.getAttribute("aria-expanded") === "true"
  ) {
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
          // true, bukan angka: progres track tidak boleh tertinggal dari scroll saat pin dilepas.
          scrub: true,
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

  // Konten dinamis mengganti isi track; tanpa refresh, jarak pin memakai jumlah kartu lama.
  window.addEventListener("content:ready", () => ScrollTrigger.refresh());
}

// Lightbox album: tiap kartu galeri menyimpan beberapa foto di dalam figure-nya.
if (activityGallery) {
  const lightbox = document.querySelector("#gallery-lightbox");

  if (lightbox) {
    const lightboxTitle = lightbox.querySelector("#gallery-lightbox-title");
    const lightboxCounter = lightbox.querySelector("#gallery-lightbox-counter");
    const lightboxImage = lightbox.querySelector("#gallery-lightbox-image");
    const lightboxCaption = lightbox.querySelector("#gallery-lightbox-caption");
    const lightboxStatus = lightbox.querySelector("#gallery-lightbox-status");
    const lightboxThumbs = lightbox.querySelector("#gallery-lightbox-thumbs");
    const lightboxClose = lightbox.querySelector("#gallery-lightbox-close");
    const lightboxPrev = lightbox.querySelector("#gallery-lightbox-prev");
    const lightboxNext = lightbox.querySelector("#gallery-lightbox-next");
    const lightboxFrame = lightbox.querySelector(".gallery-lightbox__frame");

    let slides = [];
    let activeIndex = 0;
    let activeTrigger = null;
    let thumbButtons = [];
    let swipeStart = null;

    const wrapSlideIndex = (index) => (index + slides.length) % slides.length;

    const updateThumbState = () => {
      thumbButtons.forEach((button, index) => {
        if (index === activeIndex) {
          button.setAttribute("aria-current", "true");
        } else {
          button.removeAttribute("aria-current");
        }
      });
    };

    const showSlide = (index, direction = 0, animate = true) => {
      if (!slides.length) {
        return;
      }

      activeIndex = wrapSlideIndex(index);
      const slide = slides[activeIndex];

      lightboxImage.setAttribute("src", slide.src);
      lightboxImage.alt = slide.alt;
      lightboxImage.setAttribute("width", slide.width);
      lightboxImage.setAttribute("height", slide.height);
      lightboxImage.style.objectPosition = slide.position;
      lightboxCounter.textContent = `${activeIndex + 1} / ${slides.length}`;
      if (lightboxCaption) {
        lightboxCaption.textContent = slide.caption;
      }
      lightboxStatus.textContent = `Foto ${activeIndex + 1} dari ${slides.length}: ${slide.caption}`;

      const hasMultipleSlides = slides.length > 1;
      lightboxPrev.disabled = !hasMultipleSlides;
      lightboxNext.disabled = !hasMultipleSlides;
      updateThumbState();

      gsap.killTweensOf(lightboxImage);

      if (animate && hasMultipleSlides && direction !== 0) {
        if (reducedMotionPreference.matches) {
          gsap.set(lightboxImage, {
            clearProps: "transform,opacity,visibility",
          });
        } else {
          gsap.fromTo(
            lightboxImage,
            { x: direction * 36, autoAlpha: 0 },
            {
              x: 0,
              autoAlpha: 1,
              duration: 0.3,
              ease: "power2.out",
              overwrite: true,
            },
          );
        }
      } else {
        gsap.set(lightboxImage, { clearProps: "transform,opacity,visibility" });
      }

      const activeThumb = thumbButtons[activeIndex];
      if (activeThumb) {
        activeThumb.scrollIntoView({
          block: "nearest",
          inline: "center",
          behavior: reducedMotionPreference.matches ? "auto" : "smooth",
        });
      }
    };

    const buildThumbs = () => {
      thumbButtons = slides.map((slide, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "gallery-lightbox__thumb";
        button.setAttribute(
          "aria-label",
          `Tampilkan foto ${index + 1} dari ${slides.length}: ${slide.caption}`,
        );

        const thumb = document.createElement("img");
        thumb.src = slide.src;
        thumb.alt = "";
        thumb.width = Number(slide.width) || 2048;
        thumb.height = Number(slide.height) || 942;
        thumb.loading = "lazy";
        thumb.decoding = "async";
        thumb.style.objectPosition = slide.position;

        button.append(thumb);
        button.addEventListener("click", () => {
          const direction = index > activeIndex ? 1 : -1;
          showSlide(index, direction);
        });

        return button;
      });

      lightboxThumbs.replaceChildren(...thumbButtons);
      lightboxThumbs.hidden = slides.length < 2;
    };

    const openAlbum = (trigger) => {
      const figure = trigger.closest(".activity-gallery__card");
      if (!figure) {
        return;
      }

      const albumImages = Array.from(figure.querySelectorAll("img"));
      if (!albumImages.length) {
        return;
      }

      const albumTitle =
        figure.dataset.title || albumImages[0].alt || "Galeri Kegiatan";

      slides = albumImages.map((image) => ({
        src: image.getAttribute("src"),
        alt: image.alt || albumTitle,
        caption: image.dataset.caption || albumTitle,
        position: image.dataset.position || "center",
        width: image.getAttribute("width") || "2048",
        height: image.getAttribute("height") || "942",
      }));
      activeIndex = 0;
      activeTrigger = trigger;
      lightboxTitle.textContent = albumTitle;

      buildThumbs();

      if (!lightbox.open) {
        lightbox.showModal();
      }

      document.documentElement.classList.add("gallery-lightbox-open");
      showSlide(0, 0, false);
    };

    activityGallery.addEventListener("click", (event) => {
      const trigger = event.target.closest(".activity-gallery__trigger");
      if (trigger && activityGallery.contains(trigger)) {
        openAlbum(trigger);
      }
    });

    lightboxClose.addEventListener("click", () => lightbox.close());

    lightboxPrev.addEventListener("click", () => {
      showSlide(activeIndex - 1, -1);
    });

    lightboxNext.addEventListener("click", () => {
      showSlide(activeIndex + 1, 1);
    });

    lightbox.addEventListener("keydown", (event) => {
      if (slides.length < 2) {
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        showSlide(activeIndex - 1, -1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        showSlide(activeIndex + 1, 1);
      }
    });

    lightbox.addEventListener("click", (event) => {
      if (event.target !== lightbox) {
        return;
      }

      const bounds = lightbox.getBoundingClientRect();
      const clickedInside =
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom;

      if (!clickedInside) {
        lightbox.close();
      }
    });

    lightboxFrame.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button")) {
        return;
      }

      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }

      if (event.pointerType === "mouse") {
        event.preventDefault();
      }

      swipeStart = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
      lightboxFrame.setPointerCapture(event.pointerId);
    });

    lightboxFrame.addEventListener("pointerup", (event) => {
      if (!swipeStart || swipeStart.id !== event.pointerId) {
        return;
      }

      const deltaX = event.clientX - swipeStart.x;
      const deltaY = event.clientY - swipeStart.y;
      swipeStart = null;

      if (
        slides.length < 2 ||
        Math.abs(deltaX) < 45 ||
        Math.abs(deltaX) <= Math.abs(deltaY)
      ) {
        return;
      }

      const direction = deltaX < 0 ? 1 : -1;
      showSlide(activeIndex + direction, direction);
    });

    lightboxFrame.addEventListener("pointercancel", () => {
      swipeStart = null;
    });

    lightbox.addEventListener("close", () => {
      document.documentElement.classList.remove("gallery-lightbox-open");
      swipeStart = null;
      gsap.killTweensOf(lightboxImage);
      gsap.set(lightboxImage, { clearProps: "transform,opacity,visibility" });

      const triggerToFocus = activeTrigger;
      activeTrigger = null;
      if (triggerToFocus) {
        triggerToFocus.focus();
      }
    });
  }
}

// Papan Informasi: satu dialog dipakai untuk semua berita.
const newsDialog = document.querySelector("#news-dialog");
const newsTriggers = document.querySelectorAll("[data-news-open]");

if (newsDialog) {
  const newsScroll = newsDialog.querySelector("#news-dialog-scroll");
  const newsClose = newsDialog.querySelector("#news-dialog-close");
  let activeNewsTrigger = null;

  const openNews = (trigger) => {
    const template = document.getElementById(trigger.dataset.newsOpen);
    if (!template) {
      return;
    }

    activeNewsTrigger = trigger;
    newsScroll.replaceChildren(template.content.cloneNode(true));

    newsScroll.querySelectorAll(".news-article__figure").forEach((figure) => {
      const image = figure.querySelector("img");
      if (image && image.height > image.width) {
        figure.classList.add("is-portrait");
      }
    });

    if (!newsDialog.open) {
      newsDialog.showModal();
    }

    document.documentElement.classList.add("news-dialog-open");
    newsScroll.scrollTop = 0;
    newsScroll.focus({ preventScroll: true });
  };

  newsTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => openNews(trigger));
  });

  newsClose.addEventListener("click", () => newsDialog.close());

  newsDialog.addEventListener("click", (event) => {
    if (event.target !== newsDialog) {
      return;
    }

    const bounds = newsDialog.getBoundingClientRect();
    const isInside =
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom;

    if (!isInside) {
      newsDialog.close();
    }
  });

  newsDialog.addEventListener("close", () => {
    document.documentElement.classList.remove("news-dialog-open");
    newsScroll.replaceChildren();

    const triggerToFocus = activeNewsTrigger;
    activeNewsTrigger = null;
    if (triggerToFocus) {
      triggerToFocus.focus({ preventScroll: true });
    }
  });
}
