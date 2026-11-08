/* Shared CV model and PDF layout. No DOM, storage or network access. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CvCore = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const VERSION = 2;
  const SECTIONS = {
    summary: "Profil zawodowy",
    experience: "Doświadczenie zawodowe",
    education: "Edukacja",
    projects: "Projekty",
    activities: "Staże i wolontariat",
    languages: "Języki",
    skills: "Umiejętności",
    softSkills: "Kompetencje miękkie",
    certificates: "Certyfikaty",
  };
  const SIDEBAR_ORDER = ["languages", "skills", "softSkills", "certificates"];
  const EN_SECTIONS = {
    summary: "Professional summary",
    experience: "Work experience",
    education: "Education",
    projects: "Projects",
    activities: "Internships and volunteering",
    languages: "Languages",
    skills: "Skills",
    softSkills: "Soft skills",
    certificates: "Certifications",
  };
  const HIDEABLE = [...Object.keys(SECTIONS), "links", "photo"];
  function sectionLabels(language = "pl") {
    return language === "en" ? EN_SECTIONS : SECTIONS;
  }
  const LAYOUT_REVISION = 1;
  const COLLECTIONS = [
    "experience",
    "education",
    "projects",
    "activities",
    "certificates",
    "languages",
    "websites",
  ];
  const PERSONAL = [
    "fullName",
    "jobTitle",
    "email",
    "phone",
    "address",
    "summary",
    "rodo",
    "linkedin",
    "github",
    "website",
  ];
  const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "Ojczysty"];
  let sequence = 0;
  function uid() {
    return (
      "cv_" +
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : Date.now().toString(36) + "_" + ++sequence)
    );
  }
  function empty() {
    return {
      version: VERSION,
      personal: Object.fromEntries(PERSONAL.map((key) => [key, ""])),
      skills: "",
      softSkills: "",
      photo: null,
      ...Object.fromEntries(COLLECTIONS.map((key) => [key, []])),
      settings: {
        language: "pl",
        hiddenSections: [],
        template: "modern",
        layoutRevision: LAYOUT_REVISION,
        fontSize: 10.5,
        sectionOrder: Object.keys(SECTIONS),
      },
    };
  }
  function newItem(kind) {
    const base = { id: uid() };
    if (kind === "experience" || kind === "activities")
      return {
        ...base,
        title: "",
        company: "",
        periods: [],
        legacyDate: "",
        description: "",
        url: "",
      };
    if (kind === "education")
      return {
        ...base,
        school: "",
        city: "",
        degree: "",
        periods: [],
        legacyDate: "",
      };
    if (kind === "projects")
      return { ...base, title: "", role: "", description: "", url: "" };
    if (kind === "certificates")
      return { ...base, name: "", issuer: "", date: "", url: "" };
    if (kind === "languages") return { ...base, name: "", level: "B2" };
    if (kind === "websites") return { ...base, label: "", url: "" };
    throw new Error("Nieznana sekcja.");
  }
  function string(value, field, max = 10000) {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string" || value.length > max)
      throw new Error("Nieprawidłowe lub zbyt długie pole: " + field + ".");
    return value;
  }
  function record(value, field) {
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error("Nieprawidłowe dane: " + field + ".");
    return value;
  }
  function list(value, field, max = 100) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > max)
      throw new Error(
        "Nieprawidłowa lista: " + field + " (maks. " + max + ").",
      );
    return value;
  }
  function normalize(raw) {
    record(raw, "projekt");
    if (raw.version !== undefined && raw.version !== VERSION)
      throw new Error("Nieobsługiwana wersja projektu.");
    record(raw.personal, "dane osobowe");
    const data = empty();
    PERSONAL.forEach((key) => {
      data.personal[key] = string(
        raw.personal[key],
        key,
        key === "summary" || key === "rodo"
          ? 10000
          : key === "linkedin" || key === "github" || key === "website"
            ? 2048
            : 300,
      );
    });
    data.skills = string(raw.skills, "umiejętności");
    data.softSkills = string(raw.softSkills, "kompetencje");
    const legacy = raw.version === undefined;
    const aliases = {
      experience: {
        title: "exp-title",
        company: "exp-company",
        legacyDate: "exp-date",
        description: "exp-desc",
        url: "exp-link",
      },
      education: {
        school: "edu-school",
        city: "edu-city",
        degree: "edu-degree",
        legacyDate: "edu-date",
      },
      certificates: {
        name: "cert-name",
        issuer: "cert-issuer",
        date: "cert-date",
        url: "cert-link",
      },
      languages: { name: "lang-name", level: "lang-level" },
      websites: { label: "web-label", url: "web-url" },
    };
    COLLECTIONS.forEach((kind) => {
      const usedIds = new Set();
      data[kind] = list(raw[kind], kind).map((rawItem) => {
        record(rawItem, kind);
        const item = newItem(kind);
        if (
          typeof rawItem.id === "string" &&
          /^[\w-]{1,80}$/.test(rawItem.id) &&
          !usedIds.has(rawItem.id)
        )
          item.id = rawItem.id;
        usedIds.add(item.id);
        Object.keys(item)
          .filter((key) => key !== "id" && key !== "periods")
          .forEach((key) => {
            item[key] = string(
              legacy && aliases[kind]
                ? rawItem[aliases[kind][key]]
                : rawItem[key],
              kind + "." + key,
              key === "description" ? 20000 : key === "url" ? 2048 : 300,
            );
            if (
              key === "legacyDate" ||
              (kind === "certificates" && key === "date")
            ) {
              item[key] = normalizeDateText(item[key]);
            }
          });
        if ("periods" in item) {
          item.periods = list(rawItem.periods, "okresy zatrudnienia", 20).map(
            (period) => {
              record(period, "okres");
              if (
                period.current !== undefined &&
                typeof period.current !== "boolean"
              )
                throw new Error("Nieprawidłowa opcja „obecnie”.");
              const result = {
                start: string(period.start, "początek okresu", 7),
                end: string(period.end, "koniec okresu", 7),
                current: period.current === true,
              };
              for (const date of [result.start, result.end])
                if (date && !/^\d{4}-(0[1-9]|1[0-2])$/.test(date))
                  throw new Error("Nieprawidłowy miesiąc w projekcie.");
              return result;
            },
          );
        }
        if (kind === "languages") {
          if (item.level === "Native") item.level = "Ojczysty";
          if (!LEVELS.includes(item.level)) item.level = "B2";
        }
        return item;
      });
    });
    if (raw.photo) {
      const photo =
        typeof raw.photo === "string"
          ? { source: raw.photo, data: raw.photo, crop: {} }
          : record(raw.photo, "zdjęcie");
      const source = string(
        photo.source || photo.data,
        "oryginał zdjęcia",
        8000000,
      );
      const image = string(photo.data, "zdjęcie", 8000000);
      const imagePattern =
        /^data:image\/(?:jpeg|png|webp|avif);base64,[A-Za-z0-9+/=\r\n]+$/;
      if (!imagePattern.test(source) || !imagePattern.test(image))
        throw new Error("Nieprawidłowe zdjęcie w projekcie.");
      const crop = photo.crop || {};
      const bounded = (value, min, max, fallback) =>
        typeof value === "number" && Number.isFinite(value)
          ? Math.min(max, Math.max(min, value))
          : fallback;
      data.photo = {
        source,
        data: image,
        crop: {
          zoom: bounded(crop.zoom, 1, 3, 1),
          x: bounded(crop.x, -1, 1, 0),
          y: bounded(crop.y, -1, 1, 0),
        },
      };
    }
    if (raw.settings) {
      record(raw.settings, "ustawienia");
      if (
        raw.settings.language !== undefined &&
        !["pl", "en"].includes(raw.settings.language)
      )
        throw new Error("Nieobsługiwany język CV.");
      data.settings.language = raw.settings.language || "pl";
      data.settings.hiddenSections = [
        ...new Set(
          list(raw.settings.hiddenSections, "ukryte sekcje", 20).filter((key) =>
            HIDEABLE.includes(key),
          ),
        ),
      ];
      data.settings.template =
        raw.settings.template === "classic" ? "classic" : "modern";
      data.settings.fontSize = [10, 10.5, 11].includes(
        Number(raw.settings.fontSize),
      )
        ? Number(raw.settings.fontSize)
        : 10.5;
      const order = list(raw.settings.sectionOrder, "kolejność sekcji", 20);
      data.settings.sectionOrder = [
        ...new Set([
          ...order.filter(
            (key) => typeof key === "string" && Object.hasOwn(SECTIONS, key),
          ),
          ...Object.keys(SECTIONS),
        ]),
      ];
    }
    // Upgrade projects created before the compact two-column layout. Keep the
    // main-column order, all content and subsequent deliberate layout choices.
    if (raw.settings?.layoutRevision !== LAYOUT_REVISION) {
      data.settings.template = "modern";
      let sidebarIndex = 0;
      data.settings.sectionOrder = data.settings.sectionOrder.map((key) =>
        SIDEBAR_ORDER.includes(key) ? SIDEBAR_ORDER[sidebarIndex++] : key,
      );
    }
    return data;
  }
  function normalizeUrl(value) {
    if (!value || !value.trim()) return "";
    const text = value.trim();
    if (
      /[\s<>"'\\\u0000-\u001f]/.test(text) ||
      (/^[a-z][\w+.-]*:/i.test(text) && !/^https?:\/\//i.test(text))
    )
      return "";
    try {
      const url = new URL(
        /^https?:\/\//i.test(text) ? text : "https://" + text,
      );
      if (
        !["https:", "http:"].includes(url.protocol) ||
        !url.hostname.includes(".") ||
        url.username ||
        url.password
      )
        return "";
      return url.href;
    } catch (_) {
      return "";
    }
  }
  function meaningful(item) {
    return Object.entries(item).some(
      ([key, value]) =>
        !["id", "level"].includes(key) &&
        (typeof value === "string"
          ? !!value.trim()
          : Array.isArray(value) &&
            value.some((p) => p.start || p.end || p.current)),
    );
  }
  function validate(data) {
    const errors = [],
      warnings = [];
    const p = data.personal;
    const hidden = new Set(data.settings.hiddenSections || []);
    if (!p.fullName.trim()) errors.push("Podaj imię i nazwisko.");
    if (!p.email.trim() && !p.phone.trim())
      errors.push("Podaj co najmniej jeden kontakt: e-mail lub telefon.");
    if (
      p.email &&
      !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(p.email.trim())
    )
      errors.push("Popraw adres e-mail.");
    if (p.phone && p.phone.replace(/\D/g, "").length < 7)
      errors.push("Sprawdź numer telefonu — jest zbyt krótki.");
    for (const key of ["linkedin", "github", "website"])
      if (!hidden.has("links") && p[key] && !normalizeUrl(p[key]))
        errors.push(
          "Popraw adres strony w polu " +
            { linkedin: "LinkedIn", github: "GitHub", website: "portfolio" }[
              key
            ] +
            ".",
        );
    if (p.summary.length > 650)
      warnings.push(
        "Profil zawodowy jest długi. Rozważ skrócenie go do 2–4 zdań.",
      );
    COLLECTIONS.forEach((kind) =>
      data[kind].forEach((item, index) => {
        if (hidden.has(kind) || (kind === "websites" && hidden.has("links")))
          return;
        if (!meaningful(item)) return;
        const label = (SECTIONS[kind] || "Linki") + ", pozycja " + (index + 1);
        const required = {
          experience: ["title"],
          activities: ["title"],
          education: ["school"],
          projects: ["title"],
          certificates: ["name"],
          languages: ["name"],
          websites: ["label", "url"],
        }[kind];
        const names = {
          title: "nazwa stanowiska / projektu",
          school: "szkoła / uczelnia",
          name: "nazwa",
          label: "etykieta",
          url: "adres strony",
        };
        required.forEach((key) => {
          if (!item[key].trim())
            errors.push(label + ": uzupełnij pole „" + names[key] + "”.");
        });
        if (item.url && !normalizeUrl(item.url))
          errors.push(label + ": popraw adres strony.");
        if (item.description && item.description.length > 2200)
          warnings.push(
            label + ": opis jest długi; wybierz najważniejsze osiągnięcia.",
          );
        (item.periods || []).forEach((period, n) => {
          if ((period.end || period.current) && !period.start)
            errors.push(
              label + ", okres " + (n + 1) + ": podaj datę rozpoczęcia.",
            );
          if (period.start && !period.end && !period.current)
            errors.push(
              label +
                ", okres " +
                (n + 1) +
                ": podaj koniec lub zaznacz „obecnie”.",
            );
          if (
            period.start &&
            period.end &&
            !period.current &&
            period.end < period.start
          )
            errors.push(
              label + ": koniec okresu jest wcześniejszy niż początek.",
            );
        });
      }),
    );
    if (
      !data.experience.some(meaningful) &&
      !data.education.some(meaningful) &&
      !data.projects.some(meaningful) &&
      !data.activities.some(meaningful)
    )
      warnings.push(
        "Dodaj doświadczenie, edukację, projekt lub inną aktywność, aby CV opisywało Twoje kwalifikacje.",
      );
    return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
  }
  function splitSkills(value) {
    return [
      ...new Set(
        value
          .split(/[,\n]/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ];
  }
  function formatMonth(date) {
    return date ? date.slice(5) + "." + date.slice(0, 4) : "";
  }
  function normalizeDateText(value) {
    return value.replace(/[\u2010-\u2015\u2212]/g, "-");
  }
  function periodTexts(item, language = "pl") {
    return [
      language === "en"
        ? normalizeDateText(item.legacyDate || "").replace(
            /\bobecnie\b/gi,
            "present",
          )
        : normalizeDateText(item.legacyDate || ""),
      ...(item.periods || [])
        .filter((p) => p.start || p.end || p.current)
        .map((p) =>
          [
            formatMonth(p.start),
            p.current
              ? language === "en"
                ? "present"
                : "obecnie"
              : formatMonth(p.end),
          ]
            .filter(Boolean)
            .join(" - "),
        ),
    ].filter(Boolean);
  }
  function parseDescription(value) {
    const blocks = [];
    value.split(/\r?\n/).forEach((line) => {
      const text = line.trim();
      if (!text) return;
      const bullet = /^[•●▪◦*\-–]\s+(.+)$/.exec(text);
      const numbered = /^(\d+)[.)]\s+(.+)$/.exec(text);
      const type = bullet ? "ul" : numbered ? "ol" : "text";
      const previous = blocks[blocks.length - 1];
      if (
        type !== "text" &&
        previous &&
        previous.type === type &&
        (type !== "ol" ||
          Number(numbered[1]) === previous.start + previous.items.length)
      )
        previous.items.push(bullet ? bullet[1] : numbered[2]);
      else if (type !== "text")
        blocks.push({
          type,
          items: [bullet ? bullet[1] : numbered[2]],
          ...(numbered ? { start: Number(numbered[1]) } : {}),
        });
      else blocks.push({ type, text });
    });
    return blocks;
  }
  function descriptionNodes(value, compact = false) {
    return parseDescription(value).map((block) =>
      block.type === "text"
        ? { text: block.text, margin: [0, 0, 0, compact ? 2 : 4] }
        : {
            [block.type]: block.items.map((text) => ({
              text,
              margin: [0, 0, 0, compact ? 1.5 : 3],
            })),
            ...(block.type === "ol" ? { start: block.start } : {}),
            margin: [0, 1, 0, compact ? 3 : 5],
          },
    );
  }
  function urlNode(label, value, fontSize = 9) {
    const link = normalizeUrl(value);
    if (!link) return null;
    const url = new URL(link);
    const visible = (
      url.host + (url.pathname === "/" ? "" : url.pathname)
    ).replace(/\/$/, "");
    return {
      text:
        label +
        ": " +
        (visible.length > 90 ? visible.slice(0, 87) + "…" : visible),
      link,
      color: "#4b4f54",
      decoration: "underline",
      fontSize,
      margin: [0, 2, 0, 3],
    };
  }
  function buildPdfDefinition(data, { preview = false } = {}) {
    const p = data.personal,
      size = data.settings.fontSize,
      compact = data.settings.template === "modern",
      horizontalMargin = compact ? 36 : 42,
      bodyWidth = 595.28 - 2 * horizontalMargin;
    const language = data.settings.language || "pl",
      english = language === "en";
    const labels = sectionLabels(language),
      hidden = new Set(data.settings.hiddenSections || []);
    const content = [],
      sections = {};
    const contacts = [];
    if (p.email.trim())
      contacts.push({
        text: p.email.trim(),
        ...(/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(p.email.trim())
          ? { link: "mailto:" + p.email.trim() }
          : {}),
        fontSize: 9,
        margin: [0, 0, 0, compact ? 2 : 3],
      });
    if (p.phone.trim())
      contacts.push({
        text: p.phone.trim(),
        fontSize: 9,
        margin: [0, 0, 0, compact ? 2 : 3],
      });
    if (p.address.trim())
      contacts.push({
        text: p.address.trim(),
        fontSize: 9,
        margin: [0, 0, 0, compact ? 2 : 3],
      });
    (hidden.has("links")
      ? []
      : [
          ["LinkedIn", p.linkedin],
          ["GitHub", p.github],
          ["Portfolio", p.website],
          ...data.websites.filter(meaningful).map((i) => [i.label, i.url]),
        ]
    ).forEach(([label, url]) => {
      const node = urlNode(label, url);
      if (node && compact) node.margin = [0, 1, 0, 2];
      if (node) contacts.push(node);
    });
    const header = [
      {
        text:
          p.fullName.trim() ||
          (preview ? (english ? "Your name" : "Twoje imię i nazwisko") : ""),
        style: "name",
      },
      ...(p.jobTitle.trim()
        ? [{ text: p.jobTitle.trim(), style: "jobTitle" }]
        : []),
      ...contacts,
    ];
    content.push({
      columns: [
        { width: "*", stack: header },
        ...(data.photo && !hidden.has("photo")
          ? [
              {
                width: compact ? 76 : 82,
                image: data.photo.data,
                fit: compact ? [72, 96] : [78, 104],
                alignment: "right",
              },
            ]
          : []),
      ],
      columnGap: compact ? 16 : 20,
      margin: [0, 0, 0, compact ? 10 : 14],
    });
    content.push({
      canvas: [
        {
          type: "line",
          x1: 0,
          y1: 0,
          x2: bodyWidth,
          y2: 0,
          lineWidth: 1.5,
          lineColor: "#2257d5",
        },
      ],
      margin: [0, 0, 0, 6],
    });
    const section = (key, nodes) => {
      if (!nodes.length || hidden.has(key)) return;
      const heading = {
        text: labels[key].toLocaleUpperCase(english ? "en-GB" : "pl-PL"),
        style: "sectionHeading",
        headlineLevel: 1,
      };
      // Keep section headings with the first short item header. A nested
      // unbreakable column can otherwise move to the next page on its own.
      sections[key] = nodes[0].unbreakable
        ? [{ stack: [heading, nodes[0]], unbreakable: true }, ...nodes.slice(1)]
        : [heading, ...nodes];
    };
    if (p.summary.trim())
      section("summary", [
        { text: p.summary.trim(), margin: [0, 0, 0, compact ? 3 : 6] },
      ]);
    [
      "experience",
      "activities",
      "education",
      "projects",
      "certificates",
    ].forEach((kind) => {
      const nodes = [];
      data[kind].filter(meaningful).forEach((item) => {
        const title =
          item.title ||
          item.school ||
          item.name ||
          (preview ? "Uzupełnij nazwę" : "");
        const subtitle =
          kind === "education"
            ? [item.degree, item.city].filter(Boolean).join(" · ")
            : item.company || item.role || item.issuer;
        const dates =
          kind === "certificates"
            ? [normalizeDateText(item.date)].filter(Boolean)
            : periodTexts(item, language);
        const details = [{ text: title, style: "itemTitle" }];
        if (subtitle) details.push({ text: subtitle, style: "itemSubtitle" });
        const datesOnRight =
          dates.length && (kind === "experience" || kind === "activities");
        if (!datesOnRight)
          dates.forEach((date) =>
            details.push({ text: date, style: "itemDate" }),
          );
        const link = urlNode(
          kind === "certificates"
            ? english
              ? "Certificate"
              : "Certyfikat"
            : kind === "projects"
              ? english
                ? "Project"
                : "Projekt"
              : "Link",
          item.url,
        );
        if (link) details.push(link);
        const head = datesOnRight
          ? [
              {
                columns: [
                  { width: "*", stack: details },
                  {
                    width: 98,
                    stack: dates.map((date) => ({
                      text: date,
                      style: "itemDate",
                      alignment: "right",
                    })),
                  },
                ],
                columnGap: 8,
              },
            ]
          : details;
        const key = kind + "_" + item.id,
          description = descriptionNodes(item.description || "", compact);
        if (description.length) description[0].id = "intro_" + key;
        nodes.push({
          id: "header_" + key,
          stack: head,
          unbreakable: true,
          headlineLevel: 2,
          margin: [0, 0, 0, compact ? 2 : 4],
        });
        nodes.push(...description);
        nodes.push({ text: "", margin: [0, 0, 0, compact ? 3 : 6] });
      });
      section(kind, nodes);
    });
    ["skills", "softSkills"].forEach((kind) => {
      const skills = splitSkills(data[kind]);
      if (skills.length)
        section(kind, [
          {
            ...(data.settings.template === "modern"
              ? { ul: skills.map((text) => ({ text, margin: [0, 0, 0, 1.5] })) }
              : { text: skills.join(", ") }),
            margin: [0, 0, 0, compact ? 3 : 5],
          },
        ]);
    });
    section(
      "languages",
      data.languages.filter(meaningful).map((item) => ({
        text: [
          { text: item.name + ": ", bold: true },
          english && item.level === "Ojczysty" ? "Native" : item.level,
        ],
        margin: [0, 0, 0, compact ? 2 : 4],
      })),
    );
    const order = data.settings.sectionOrder;
    if (data.settings.template === "modern") {
      const side = new Set(SIDEBAR_ORDER);
      const mainNodes = order
        .filter((key) => !side.has(key))
        .flatMap((key) => sections[key] || []);
      const sideNodes = order
        .filter((key) => side.has(key))
        .flatMap((key) => sections[key] || []);
      if (mainNodes.length && sideNodes.length)
        content.push({
          columns: [
            { width: "*", stack: mainNodes },
            { width: 150, stack: sideNodes, fontSize: Math.min(size, 10) },
          ],
          columnGap: 20,
        });
      else content.push(...mainNodes, ...sideNodes);
    } else content.push(...order.flatMap((key) => sections[key] || []));
    if (p.rodo.trim())
      content.push({
        text: p.rodo.trim(),
        fontSize: 7.5,
        color: "#666a70",
        lineHeight: 1.2,
        margin: [0, compact ? 10 : 18, 0, 0],
      });
    return {
      pageSize: "A4",
      pageMargins: compact ? [36, 32, 36, 32] : [42, 40, 42, 42],
      content,
      info: {
        title: (p.fullName.trim() || "CV") + " — CV",
        author: p.fullName.trim(),
        subject: p.jobTitle.trim(),
        creator: "CV Mistrz",
      },
      defaultStyle: {
        font: "Roboto",
        fontSize: size,
        color: "#4b4f54",
        lineHeight: compact ? 1.1 : 1.15,
      },
      styles: {
        name: {
          font: "OpenSans",
          fontSize: compact ? 24 : 26,
          bold: true,
          color: "#202328",
          lineHeight: 1,
          margin: [0, 0, 0, 5],
        },
        jobTitle: {
          font: "OpenSans",
          fontSize: 12.5,
          color: "#202328",
          lineHeight: 1.05,
          margin: [0, 0, 0, compact ? 7 : 10],
        },
        sectionHeading: {
          font: "OpenSans",
          fontSize: 11,
          bold: true,
          color: "#202328",
          lineHeight: 1.1,
          margin: compact ? [0, 8, 0, 5] : [0, 10, 0, 6],
        },
        itemTitle: {
          font: "OpenSans",
          fontSize: size + 1,
          bold: true,
          color: "#202328",
          lineHeight: 1.1,
        },
        itemSubtitle: {
          fontSize: size,
          color: "#4b4f54",
          lineHeight: 1.1,
          margin: compact ? [0, 1, 0, 1] : [0, 2, 0, 2],
        },
        itemDate: {
          fontSize: 9,
          color: "#666a70",
          lineHeight: 1,
          margin: [0, 1, 0, compact ? 1 : 2],
        },
      },
      footer: (page, total) => ({
        text: page + " / " + total,
        fontSize: 8,
        color: "#777b80",
        alignment: "right",
        margin: [horizontalMargin, compact ? 10 : 14, horizontalMargin, 0],
      }),
      pageBreakBefore: (node, following, next) => {
        if (node.headlineLevel === 1) return following.length === 0;
        if (node.headlineLevel === 2 && node.id) {
          const intro = node.id.replace(/^header_/, "intro_");
          return (
            next.some((value) => value.id === intro) &&
            !following.some((value) => value.id === intro)
          );
        }
        return false;
      },
    };
  }
  function filename(name) {
    return (
      (name
        .trim()
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
        .replace(/\s+/g, "_")
        .replace(/[. ]+$/, "")
        .slice(0, 100) || "Moje") + "_CV"
    );
  }
  return {
    VERSION,
    SECTIONS,
    sectionLabels,
    HIDEABLE,
    COLLECTIONS,
    PERSONAL,
    LEVELS,
    uid,
    empty,
    newItem,
    normalize,
    normalizeUrl,
    meaningful,
    validate,
    splitSkills,
    periodTexts,
    parseDescription,
    descriptionNodes,
    buildPdfDefinition,
    filename,
  };
});
