document.documentElement.classList.add("js");

(() => {
  const navToggle = document.querySelector(".nav-toggle");
  const siteNav = document.querySelector("#site-nav");
  const navLinks = [...document.querySelectorAll(".site-nav a")];
  const progressBar = document.querySelector("#page-progress-bar");
  const searchInput = document.querySelector("#paper-search");
  const filterButtons = [...document.querySelectorAll(".filter-button")];
  const papers = [...document.querySelectorAll("[data-topic]")];
  const resultCount = document.querySelector("#result-count");
  const emptyState = document.querySelector("#empty-state");
  const resetButton = document.querySelector("#reset-filters");
  let activeFilter = "all";
  let scrollTicking = false;

  document.querySelector("#year").textContent = new Date().getFullYear();

  function setNav(open) {
    navToggle?.setAttribute("aria-expanded", String(open));
    siteNav?.classList.toggle("is-open", open);
    document.body.classList.toggle("nav-open", open);
    const label = navToggle?.querySelector(".sr-only");
    if (label) label.textContent = open ? "关闭导航菜单" : "打开导航菜单";
  }

  navToggle?.addEventListener("click", () => {
    setNav(navToggle.getAttribute("aria-expanded") !== "true");
  });

  navLinks.forEach((link) => link.addEventListener("click", () => setNav(false)));

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      setNav(false);
      if (document.activeElement === searchInput) searchInput.blur();
    }
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault();
      searchInput?.focus();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) setNav(false);
  });

  function updateProgress() {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0;
    progressBar.style.width = `${progress * 100}%`;
    scrollTicking = false;
  }

  window.addEventListener("scroll", () => {
    if (!scrollTicking) {
      requestAnimationFrame(updateProgress);
      scrollTicking = true;
    }
  }, { passive: true });
  updateProgress();

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px" });

  document.querySelectorAll("[data-reveal]").forEach((element) => revealObserver.observe(element));

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((link) => {
        const active = link.getAttribute("href") === `#${entry.target.id}`;
        link.classList.toggle("is-active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-25% 0px -65%", threshold: 0 });

  document.querySelectorAll("#about, #research, #publications, #contact").forEach((section) => sectionObserver.observe(section));

  function filterPapers() {
    const query = searchInput.value.trim().toLowerCase();
    let visible = 0;

    papers.forEach((paper) => {
      const topics = paper.dataset.topic.split(" ");
      const matchesFilter = activeFilter === "all" || topics.includes(activeFilter);
      const matchesQuery = !query || paper.dataset.search.toLowerCase().includes(query);
      const show = matchesFilter && matchesQuery;
      paper.hidden = !show;
      if (show) visible += 1;
    });

    resultCount.textContent = `${String(visible).padStart(2, "0")} ${visible === 1 ? "RECORD" : "RECORDS"}`;
    emptyState.hidden = visible !== 0;
  }

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      filterButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      filterPapers();
    });
  });

  searchInput?.addEventListener("input", filterPapers);

  resetButton?.addEventListener("click", () => {
    activeFilter = "all";
    searchInput.value = "";
    filterButtons.forEach((button) => {
      const active = button.dataset.filter === "all";
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    filterPapers();
    searchInput.focus();
  });

  const copyButton = document.querySelector("#copy-email");
  copyButton?.addEventListener("click", async () => {
    const email = copyButton.dataset.email;
    let copied = false;
    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = email;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      copied = document.execCommand("copy");
      textarea.remove();
    }
    copyButton.textContent = copied ? "[ COPIED_TO_CLIPBOARD ]" : "[ COPY FAILED ]";
    window.setTimeout(() => { copyButton.textContent = "[ COPY EMAIL ]"; }, 2200);
  });
})();
