const state = {
    photoBase64: '',
};

// --- Helpery ---
const escapeHtml = (text) => {
    if (!text) return '';
    return text.replace(/[&<>"']/g, function(m) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
    });
};

const formatUrl = (url) => {
    if (!url) return '';
    if (!/^https?:\/\//i.test(url)) return 'https://' + url;
    return url;
};

const renderLinkOrText = (text, url, className = '') => {
    const safeText = escapeHtml(text);
    if (!url) return `<span class="${className}">${safeText}</span>`;
    return `<a href="${formatUrl(url)}" target="_blank" class="${className}">${safeText} 🔗</a>`;
};

// --- Inicjalizacja ---
document.addEventListener('DOMContentLoaded', () => {
    initEvents();
    addExperience();
    addEducation();
    generateCV();
});

function initEvents() {
    document.getElementById('btnUploadPhoto').onclick = () => document.getElementById('photoUpload').click();
    document.getElementById('photoUpload').onchange = handlePhoto;
    document.getElementById('btnRemovePhoto').onclick = removePhoto;

    document.getElementById('btnAddExperience').onclick = addExperience;
    document.getElementById('btnAddCertificate').onclick = addCertificate;
    document.getElementById('btnAddEducation').onclick = addEducation;
    document.getElementById('btnAddLanguage').onclick = addLanguage;
    document.getElementById('btnAddWebsite').onclick = addWebsite;

    document.querySelector('.scrollable-form').addEventListener('input', debounce(generateCV, 300));
    
    document.getElementById('btnDownloadPDF').onclick = downloadPDF;
    document.getElementById('btnDownloadATS').onclick = downloadATSPDF;
    document.getElementById('btnSaveCV').onclick = saveCV;
    document.getElementById('btnLoadCV').onclick = () => document.getElementById('loadFile').click();
    document.getElementById('loadFile').onchange = loadCV;

    const rodoText = "Wyrażam zgodę na przetwarzanie moich danych osobowych dla potrzeb niezbędnych do realizacji procesu rekrutacji (zgodnie z ustawą z dnia 10 maja 2018 roku o ochronie danych osobowych oraz zgodnie z RODO).";
    document.getElementById('rodoClause').value = rodoText;
}

// --- Dynamiczne Pola Formularza ---
function createSection(html) {
    const div = document.createElement('div');
    div.className = 'dynamic-item';
    div.innerHTML = `<button class="remove-btn" onclick="this.parentElement.remove(); generateCV()">×</button>` + html;
    return div;
}

function addExperience() {
    const html = `
        <div class="form-grid">
            <div class="input-group full-width"><input type="text" class="exp-title" placeholder="Stanowisko — użyj tytułu z ogłoszenia np. 'Specjalista ds. sprzedaży'"></div>
            <div class="input-group"><input type="text" class="exp-company" placeholder="Firma"></div>
            <div class="input-group"><input type="text" class="exp-date" placeholder="np. 01/2020 – 06/2023"></div>
            <div class="input-group full-width"><input type="url" class="exp-link" placeholder="Link do projektu/firmy (opcjonalne)"></div>
            <div class="input-group full-width"><textarea class="exp-desc" placeholder="Opisz osiągnięcia liczbami np. 'Zwiększyłem sprzedaż o 30%, zarządzałem zespołem 5 osób, wdrożyłem CRM dla 200 klientów'. Używaj słów z ogłoszenia." style="min-height:70px"></textarea></div>
        </div>
    `;
    document.getElementById('experienceContainer').appendChild(createSection(html));
}

function addCertificate() {
    const html = `
        <div class="form-grid">
            <div class="input-group full-width"><input type="text" class="cert-name" placeholder="Nazwa Certyfikatu"></div>
            <div class="input-group"><input type="text" class="cert-issuer" placeholder="Wydawca"></div>
            <div class="input-group"><input type="text" class="cert-date" placeholder="Data"></div>
            <div class="input-group full-width"><input type="url" class="cert-link" placeholder="Link do certyfikatu (URL)"></div>
        </div>
    `;
    document.getElementById('certificatesContainer').appendChild(createSection(html));
}

function addEducation() {
    const html = `
        <div class="form-grid">
            <div class="input-group full-width"><input type="text" class="edu-school" placeholder="Uczelnia / Szkoła"></div>
            <div class="input-group"><input type="text" class="edu-city" placeholder="Miejscowość"></div>
            <div class="input-group"><input type="text" class="edu-date" placeholder="np. 09/2018 – 06/2022"></div>
            <div class="input-group full-width"><input type="text" class="edu-degree" placeholder="Kierunek / Tytuł np. Licencjat, Marketing i komunikacja"></div>
        </div>
    `;
    document.getElementById('educationContainer').appendChild(createSection(html));
}

function addLanguage() {
    const html = `
        <div class="form-grid">
            <div class="input-group"><input type="text" class="lang-name" placeholder="Język"></div>
            <div class="input-group">
                <select class="lang-level">
                    <option value="A1">A1</option><option value="A2">A2</option>
                    <option value="B1">B1</option><option value="B2" selected>B2</option>
                    <option value="C1">C1</option><option value="C2">C2</option>
                    <option value="Native">Ojczysty</option>
                </select>
            </div>
        </div>
    `;
    document.getElementById('languagesContainer').appendChild(createSection(html));
}

function addWebsite() {
    const html = `
        <div class="form-grid">
            <div class="input-group"><input type="text" class="web-label" placeholder="Etykieta (np. Portfolio)"></div>
            <div class="input-group"><input type="url" class="web-url" placeholder="URL"></div>
        </div>
    `;
    document.getElementById('websitesContainer').appendChild(createSection(html));
}

// --- Generowanie Podglądu na żywo (HTML) ---
function generateCV() {
    document.getElementById('cvName').textContent = document.getElementById('fullName').value || 'Imię i Nazwisko';
    
    const jobTitleInput = document.getElementById('jobTitle').value;
    const cvTitleEl = document.getElementById('cvTitle');
    if (jobTitleInput) {
        cvTitleEl.textContent = jobTitleInput;
        cvTitleEl.classList.remove('hidden');
    } else {
        cvTitleEl.classList.add('hidden');
    }

    document.getElementById('cvSummary').textContent = document.getElementById('summary').value;

    let contactHtml = '';
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const address = document.getElementById('address').value;
    if (email) contactHtml += `<div>📧 <a href="mailto:${email}">${escapeHtml(email)}</a></div>`;
    if (phone) contactHtml += `<div>📱 ${escapeHtml(phone)}</div>`;
    if (address) contactHtml += `<div>📍 ${escapeHtml(address)}</div>`;
    
    const linkedin = document.getElementById('linkedin').value;
    const github = document.getElementById('github').value;
    const website = document.getElementById('website').value;
    if (linkedin) contactHtml += `<div>💼 ${renderLinkOrText('LinkedIn', linkedin)}</div>`;
    if (github) contactHtml += `<div>💻 ${renderLinkOrText('GitHub', github)}</div>`;
    if (website) contactHtml += `<div>🌐 ${renderLinkOrText('WWW', website)}</div>`;
    document.getElementById('cvContact').innerHTML = contactHtml;

    const img = document.getElementById('cvPhoto');
    if (state.photoBase64) {
        img.src = state.photoBase64;
        img.classList.remove('hidden');
    } else {
        img.classList.add('hidden');
    }

    renderExperience();
    renderEducation();
    renderCertificates();
    renderWebsites();
    renderSkills();
    renderSoftSkills();
    renderLanguages();

    const rodo = document.getElementById('rodoClause').value;
    document.getElementById('cvRodo').textContent = rodo;
    document.getElementById('rodoSection').classList.toggle('hidden', !rodo);
}

function renderExperience() {
    let html = '';
    document.querySelectorAll('#experienceContainer .dynamic-item').forEach(item => {
        const title = item.querySelector('.exp-title').value;
        const company = item.querySelector('.exp-company').value;
        const date = item.querySelector('.exp-date').value;
        const desc = item.querySelector('.exp-desc').value;
        const link = item.querySelector('.exp-link').value;
        if (title) {
            html += `<div class="cv-item">
                <div class="cv-item-header"><div class="cv-item-title">${escapeHtml(title)}</div><div class="cv-item-date">${escapeHtml(date)}</div></div>
                <div class="cv-item-subtitle">${renderLinkOrText(company, link)}</div>
                <div class="cv-item-desc">${escapeHtml(desc)}</div>
            </div>`;
        }
    });
    toggleSection('experienceSection', html);
}

function renderEducation() {
    let html = '';
    document.querySelectorAll('#educationContainer .dynamic-item').forEach(item => {
        const school = item.querySelector('.edu-school').value;
        const city = item.querySelector('.edu-city').value;
        const degree = item.querySelector('.edu-degree').value;
        const date = item.querySelector('.edu-date').value;
        if (school) {
            const cityText = city ? `, ${escapeHtml(city)}` : '';
            html += `<div class="cv-item">
                <div class="cv-item-header"><div class="cv-item-title">${escapeHtml(school)}${cityText}</div><div class="cv-item-date">${escapeHtml(date)}</div></div>
                <div class="cv-item-desc">${escapeHtml(degree)}</div>
            </div>`;
        }
    });
    toggleSection('educationSection', html);
}

function renderCertificates() {
    let html = '';
    document.querySelectorAll('#certificatesContainer .dynamic-item').forEach(item => {
        const name = item.querySelector('.cert-name').value;
        const issuer = item.querySelector('.cert-issuer').value;
        const date = item.querySelector('.cert-date').value;
        const link = item.querySelector('.cert-link').value;
        if (name) {
            html += `<div class="cv-item">
                <div class="cv-item-title" style="font-size:0.9rem">${renderLinkOrText(name, link)}</div>
                <div class="cv-item-date">${escapeHtml(issuer)} ${date ? `• ${date}` : ''}</div>
            </div>`;
        }
    });
    toggleSection('certificatesSection', html);
}

function renderWebsites() {
    let html = '';
    document.querySelectorAll('#websitesContainer .dynamic-item').forEach(item => {
        const label = item.querySelector('.web-label').value;
        const url = item.querySelector('.web-url').value;
        if(label && url) html += `<div>🔗 ${renderLinkOrText(label, url)}</div>`;
    });
    toggleSection('linksSection', html);
}

function renderSkills() {
    const val = document.getElementById('skills').value;
    const html = val ? val.split(',').filter(s=>s.trim()).map(s => `<span class="tag">${escapeHtml(s.trim())}</span>`).join('') : '';
    toggleSection('skillsSection', html);
}

function renderSoftSkills() {
    const val = document.getElementById('softSkills').value;
    const html = val ? val.split(',').filter(s=>s.trim()).map(s => `<span class="tag tag-soft">${escapeHtml(s.trim())}</span>`).join('') : '';
    toggleSection('softSkillsSection', html);
}

function renderLanguages() {
    let html = '';
    document.querySelectorAll('#languagesContainer .dynamic-item').forEach(item => {
        const name = item.querySelector('.lang-name').value;
        const level = item.querySelector('.lang-level').value;
        if(name) html += `<div style="margin-bottom:4px"><strong>${escapeHtml(name)}</strong>: ${level}</div>`;
    });
    toggleSection('languagesSection', html);
}

function toggleSection(id, content) {
    const el = document.getElementById(id);
    const container = el.querySelector('.tags-cloud') || el.querySelector('div') || el;
    if (content && content.trim().length > 0) {
        container.innerHTML = content;
        el.classList.remove('hidden');
    } else {
        el.classList.add('hidden');
    }
}

// --- Foto ---
function handlePhoto(e) {
    const file = e.target.files[0];
    if(file){
        const r = new FileReader();
        r.onload = (ev) => {
            state.photoBase64 = ev.target.result;
            document.getElementById('photoPreview').src = state.photoBase64;
            document.getElementById('btnRemovePhoto').style.display = 'inline-block';
            generateCV();
        }
        r.readAsDataURL(file);
    }
}

function removePhoto() {
    state.photoBase64 = '';
    document.getElementById('photoPreview').src = 'https://via.placeholder.com/100?text=Foto';
    document.getElementById('btnRemovePhoto').style.display = 'none';
    generateCV();
}

function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}


// =========================================================================
// SYSTEM EXPORTU: NATYWNY WEKTOROWY PDF (PDFMAKE)
// =========================================================================

function downloadPDF() {
    const name = document.getElementById('fullName').value || 'Imię i Nazwisko';
    const jobTitle = document.getElementById('jobTitle').value;
    const summary = document.getElementById('summary').value;
    
    // Zbieranie kontaktów
    const email = document.getElementById('email').value;
    const phone = document.getElementById('phone').value;
    const address = document.getElementById('address').value;
    const linkedin = document.getElementById('linkedin').value;
    const github = document.getElementById('github').value;
    const website = document.getElementById('website').value;
    
    const contactStack = [];
    if (email) contactStack.push({ text: email, link: 'mailto:'+email, style: 'contactText' });
    if (phone) contactStack.push({ text: phone, style: 'contactText' });
    if (address) contactStack.push({ text: address, style: 'contactText' });
    if (linkedin) contactStack.push({ text: 'LinkedIn', link: formatUrl(linkedin), style: 'contactLink' });
    if (github) contactStack.push({ text: 'GitHub', link: formatUrl(github), style: 'contactLink' });
    if (website) contactStack.push({ text: 'Portfolio', link: formatUrl(website), style: 'contactLink' });

    // Lewa kolumna nagłówka (Dane)
    const headerColumns = [
        {
            width: '*',
            stack: [
                { text: name, style: 'nameStyle' },
                jobTitle ? { text: jobTitle, style: 'jobTitleStyle' } : null,
                summary ? { text: summary, style: 'summaryStyle' } : null
            ].filter(Boolean)
        }
    ];

    // Prawa kolumna nagłówka (Zdjecie + Kontakty)
    const rightHeaderStack = [];
    if (state.photoBase64) {
        rightHeaderStack.push({
            image: state.photoBase64,
            width: 80,
            alignment: 'right',
            margin: [0, 0, 0, 10]
        });
    }
    if (contactStack.length > 0) {
        rightHeaderStack.push({ stack: contactStack, alignment: 'right' });
    }
    if (rightHeaderStack.length > 0) {
        headerColumns.push({ width: 130, stack: rightHeaderStack });
    }

    // Budowanie Kolumn:
    const leftCol = [];
    
    const getExperience = () => {
        const arr = [];
        document.querySelectorAll('#experienceContainer .dynamic-item').forEach(item => {
            const t = item.querySelector('.exp-title').value;
            const c = item.querySelector('.exp-company').value;
            const d = item.querySelector('.exp-date').value;
            const desc = item.querySelector('.exp-desc').value;
            const l = item.querySelector('.exp-link').value;
            if(t) {
                arr.push({ columns: [{ text: t, style: 'itemTitle', width: '*' }, { text: d, style: 'itemDate', width: 'auto' }] });
                let compObj = { text: c, style: 'itemSubtitle' };
                if(l) { compObj.link = formatUrl(l); compObj.decoration = 'underline'; }
                arr.push(compObj);
                if(desc) arr.push({ text: desc, style: 'itemDesc' });
                else arr.push({ text: '', margin: [0,0,0,12] });
            }
        });
        return arr;
    };
    const expData = getExperience();
    if(expData.length > 0) {
        leftCol.push({ text: 'DOŚWIADCZENIE ZAWODOWE', style: 'sectionHeader' });
        leftCol.push(...expData);
    }

    const getEducation = () => {
        const arr = [];
        document.querySelectorAll('#educationContainer .dynamic-item').forEach(item => {
            const s = item.querySelector('.edu-school').value;
            const c = item.querySelector('.edu-city').value;
            const deg = item.querySelector('.edu-degree').value;
            const d = item.querySelector('.edu-date').value;
            if (s) {
                const sc = c ? `${s}, ${c}` : s;
                arr.push({ columns: [{ text: sc, style: 'itemTitle', width: '*' }, { text: d, style: 'itemDate', width: 'auto' }] });
                if(deg) arr.push({ text: deg, style: 'itemDesc' });
                else arr.push({ text: '', margin: [0,0,0,12] });
            }
        });
        return arr;
    };
    const eduData = getEducation();
    if(eduData.length > 0) {
        leftCol.push({ text: 'EDUKACJA', style: 'sectionHeader' });
        leftCol.push(...eduData);
    }

    const rightCol = [];
    
    // --- TAGI PDF: tabela z fillColor, 1 tag = 1 wiersz, spójna kolorystyka ---
    const buildPdfTags = (value, isSoft) => {
        if (!value) return null;
        const arr = value.split(',').map(s => s.trim()).filter(Boolean);
        if (arr.length === 0) return null;

        const tableBody = arr.map(item => ([{
            text: item,
            fontSize: 8.5,
            bold: !isSoft,
            color: isSoft ? '#475569' : '#1e293b',
            fillColor: isSoft ? '#f8fafc' : '#e2e8f0',
            margin: [6, 4, 6, 4],
            border: [false, false, false, false]
        }]));

        return {
            table: {
                widths: ['*'],
                body: tableBody
            },
            layout: {
                hLineWidth: (i, node) => (i === 0 || i === node.table.body.length) ? 0 : 4,
                vLineWidth: () => 0,
                hLineColor: () => '#ffffff',
                paddingLeft: () => 0,
                paddingRight: () => 0,
                paddingTop: () => 0,
                paddingBottom: () => 0,
            },
            margin: [0, 0, 0, 14]
        };
    };

    const skills = document.getElementById('skills').value;
    const skillsPdfTags = buildPdfTags(skills, false);
    if (skillsPdfTags) {
        rightCol.push({ text: 'UMIEJĘTNOŚCI', style: 'sectionHeader' });
        rightCol.push(skillsPdfTags);
    }

    const softSkills = document.getElementById('softSkills').value;
    const softSkillsPdfTags = buildPdfTags(softSkills, true);
    if (softSkillsPdfTags) {
        rightCol.push({ text: 'KOMPETENCJE MIĘKKIE', style: 'sectionHeader' });
        rightCol.push(softSkillsPdfTags);
    }

    const getLanguages = () => {
        const arr = [];
        document.querySelectorAll('#languagesContainer .dynamic-item').forEach(item => {
            const n = item.querySelector('.lang-name').value;
            const lvl = item.querySelector('.lang-level').value;
            if(n) arr.push({ text: [{text: n+': ', bold: true, color: '#0f172a'}, {text: lvl}], style: 'langText' });
        });
        if(arr.length > 0) arr[arr.length-1].margin = [0,0,0,15];
        return arr;
    };
    const langData = getLanguages();
    if(langData.length > 0) {
        rightCol.push({ text: 'JĘZYKI OBCE', style: 'sectionHeader' });
        rightCol.push(...langData);
    }

    const getCerts = () => {
        const arr = [];
        document.querySelectorAll('#certificatesContainer .dynamic-item').forEach(item => {
            const n = item.querySelector('.cert-name').value;
            const i = item.querySelector('.cert-issuer').value;
            const d = item.querySelector('.cert-date').value;
            const l = item.querySelector('.cert-link').value;
            if(n) {
                let nameObj = { text: n, style: 'certTitle' };
                if(l) { nameObj.link = formatUrl(l); nameObj.color = '#2563eb'; nameObj.decoration = 'underline'; }
                arr.push(nameObj);
                arr.push({ text: `${i} ${d ? '• '+d : ''}`, style: 'itemDesc' });
            }
        });
        return arr;
    };
    const certData = getCerts();
    if(certData.length > 0) {
        rightCol.push({ text: 'CERTYFIKATY', style: 'sectionHeader' });
        rightCol.push(...certData);
    }

    // Struktura Dokumentu PDF
    const docDefinition = {
        pageSize: 'A4',
        pageMargins: [40, 40, 40, 60],
        content: [
            { columns: headerColumns, columnGap: 20, margin: [0, 0, 0, 15] },
            { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 2, lineColor: '#2563eb' }], margin: [0, 0, 0, 20] },
            {
                columns: [
                    { width: '65%', stack: leftCol, margin: [0, 0, 10, 0] },
                    { width: '35%', stack: rightCol }
                ],
                columnGap: 18
            }
        ],
        // POPRAWKA RODO: Sprawdza, czy generuje się OSTATNIA strona. RODO wstawiane jest tylko na samym końcu.
        footer: function(currentPage, pageCount) {
            if (currentPage !== pageCount) return null; // Jeśli to nie ostatnia strona, nie wyświetlaj RODO
            
            const rodo = document.getElementById('rodoClause').value;
            if(!rodo) return null;
            return { text: rodo, style: 'rodoStyle', margin: [40, 10, 40, 0] };
        },
        styles: {
            nameStyle: { fontSize: 24, bold: true, color: '#0f172a', margin: [0, 0, 0, 5] },
            jobTitleStyle: { fontSize: 13, bold: true, color: '#2563eb', margin: [0, 0, 0, 12], textTransform: 'uppercase' },
            summaryStyle: { fontSize: 10.5, color: '#334155', lineHeight: 1.4 },
            
            contactText: { fontSize: 9.5, color: '#475569', margin: [0, 0, 0, 4] },
            contactLink: { fontSize: 9.5, color: '#2563eb', decoration: 'underline', margin: [0, 0, 0, 4] },
            
            sectionHeader: { fontSize: 11, bold: true, color: '#2563eb', margin: [0, 5, 0, 12] },
            
            itemTitle: { fontSize: 11.5, bold: true, color: '#0f172a' },
            itemDate: { fontSize: 9.5, color: '#475569', alignment: 'right' },
            itemSubtitle: { fontSize: 10.5, bold: true, color: '#2563eb', margin: [0, 2, 0, 4] },
            itemDesc: { fontSize: 10, color: '#334155', lineHeight: 1.3, margin: [0, 0, 0, 15] },
            
            tagStyle: { fontSize: 9, lineHeight: 1.5, margin: [0, 0, 0, 14] },
            langText: { fontSize: 10, color: '#475569', margin: [0, 0, 0, 4] },
            certTitle: { fontSize: 10.5, bold: true, color: '#0f172a', margin: [0, 0, 0, 2] },
            
            rodoStyle: { fontSize: 7, color: '#64748b', alignment: 'justify', lineHeight: 1.3 }
        },
        defaultStyle: { font: 'Roboto' }
    };

    pdfMake.createPdf(docDefinition).download(`${name.replace(/\s+/g, '_')}_CV.pdf`);
}

// =========================================================================
// EKSPORT ATS-FRIENDLY: jednokolumnowy, bez emoji, bez zdjęcia, bez tabel
// =========================================================================

function downloadATSPDF() {
    const name    = document.getElementById('fullName').value || 'Imię i Nazwisko';
    const jobTitle = document.getElementById('jobTitle').value;
    const summary  = document.getElementById('summary').value;
    const email    = document.getElementById('email').value;
    const phone    = document.getElementById('phone').value;
    const address  = document.getElementById('address').value;
    const linkedin = document.getElementById('linkedin').value;
    const github   = document.getElementById('github').value;
    const website  = document.getElementById('website').value;
    const atsJobTitle  = document.getElementById('atsJobTitle').value;
    const atsKeywords  = document.getElementById('atsKeywords').value;

    const content = [];

    // ── NAGŁÓWEK ──────────────────────────────────────────────────────────
    content.push({ text: name, style: 'atsName' });
    if (jobTitle) content.push({ text: atsJobTitle || jobTitle, style: 'atsJobTitle' });

    // Kontakty jako czysty tekst — bez emoji, ATS je czyta liniowo
    const contactParts = [];
    if (email)    contactParts.push(`Email: ${email}`);
    if (phone)    contactParts.push(`Tel: ${phone}`);
    if (address)  contactParts.push(`Adres: ${address}`);
    if (linkedin) contactParts.push(`LinkedIn: ${formatUrl(linkedin)}`);
    if (github)   contactParts.push(`GitHub: ${formatUrl(github)}`);
    if (website)  contactParts.push(`Portfolio: ${formatUrl(website)}`);

    // Dodatkowe strony
    document.querySelectorAll('#websitesContainer .dynamic-item').forEach(item => {
        const label = item.querySelector('.web-label').value;
        const url   = item.querySelector('.web-url').value;
        if (label && url) contactParts.push(`${label}: ${formatUrl(url)}`);
    });

    if (contactParts.length > 0) {
        content.push({ text: contactParts.join('   |   '), style: 'atsContact' });
    }

    content.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1, lineColor: '#94a3b8' }], margin: [0, 8, 0, 14] });

    // ── PROFIL ZAWODOWY ───────────────────────────────────────────────────
    if (summary) {
        content.push({ text: 'PROFIL ZAWODOWY', style: 'atsSectionHeader' });
        content.push({ text: summary, style: 'atsBody' });
        content.push({ text: '', margin: [0, 0, 0, 10] });
    }

    // ── SŁOWA KLUCZOWE ATS (z pola ATS) ──────────────────────────────────
    if (atsKeywords) {
        content.push({ text: 'SŁOWA KLUCZOWE', style: 'atsSectionHeader' });
        content.push({ text: atsKeywords, style: 'atsBody' });
        content.push({ text: '', margin: [0, 0, 0, 10] });
    }

    // ── DOŚWIADCZENIE ─────────────────────────────────────────────────────
    const expItems = [];
    document.querySelectorAll('#experienceContainer .dynamic-item').forEach(item => {
        const t    = item.querySelector('.exp-title').value;
        const c    = item.querySelector('.exp-company').value;
        const d    = item.querySelector('.exp-date').value;
        const desc = item.querySelector('.exp-desc').value;
        if (t) {
            expItems.push({ text: `${t}${c ? ' | ' + c : ''}${d ? ' | ' + d : ''}`, style: 'atsItemTitle' });
            if (desc) expItems.push({ text: desc, style: 'atsBody' });
            expItems.push({ text: '', margin: [0, 0, 0, 6] });
        }
    });
    if (expItems.length > 0) {
        content.push({ text: 'DOŚWIADCZENIE ZAWODOWE', style: 'atsSectionHeader' });
        content.push(...expItems);
    }

    // ── EDUKACJA ──────────────────────────────────────────────────────────
    const eduItems = [];
    document.querySelectorAll('#educationContainer .dynamic-item').forEach(item => {
        const s   = item.querySelector('.edu-school').value;
        const c   = item.querySelector('.edu-city').value;
        const deg = item.querySelector('.edu-degree').value;
        const d   = item.querySelector('.edu-date').value;
        if (s) {
            const line = [s, c, deg, d].filter(Boolean).join(' | ');
            eduItems.push({ text: line, style: 'atsItemTitle' });
            eduItems.push({ text: '', margin: [0, 0, 0, 4] });
        }
    });
    if (eduItems.length > 0) {
        content.push({ text: 'EDUKACJA', style: 'atsSectionHeader' });
        content.push(...eduItems);
    }

    // ── UMIEJĘTNOŚCI ──────────────────────────────────────────────────────
    const skills = document.getElementById('skills').value;
    if (skills) {
        content.push({ text: 'UMIEJĘTNOŚCI', style: 'atsSectionHeader' });
        // Prosta lista rozdzielona przecinkami — ATS parsuje to najlepiej
        content.push({ text: skills, style: 'atsBody' });
        content.push({ text: '', margin: [0, 0, 0, 10] });
    }

    // ── KOMPETENCJE MIĘKKIE ───────────────────────────────────────────────
    const softSkills = document.getElementById('softSkills').value;
    if (softSkills) {
        content.push({ text: 'KOMPETENCJE MIĘKKIE', style: 'atsSectionHeader' });
        content.push({ text: softSkills, style: 'atsBody' });
        content.push({ text: '', margin: [0, 0, 0, 10] });
    }

    // ── JĘZYKI ────────────────────────────────────────────────────────────
    const langLines = [];
    document.querySelectorAll('#languagesContainer .dynamic-item').forEach(item => {
        const n   = item.querySelector('.lang-name').value;
        const lvl = item.querySelector('.lang-level').value;
        if (n) langLines.push(`${n}: ${lvl}`);
    });
    if (langLines.length > 0) {
        content.push({ text: 'JĘZYKI OBCE', style: 'atsSectionHeader' });
        content.push({ text: langLines.join('   |   '), style: 'atsBody' });
        content.push({ text: '', margin: [0, 0, 0, 10] });
    }

    // ── CERTYFIKATY ───────────────────────────────────────────────────────
    const certItems = [];
    document.querySelectorAll('#certificatesContainer .dynamic-item').forEach(item => {
        const n = item.querySelector('.cert-name').value;
        const i = item.querySelector('.cert-issuer').value;
        const d = item.querySelector('.cert-date').value;
        if (n) certItems.push({ text: [n, i, d].filter(Boolean).join(' | '), style: 'atsItemTitle' });
    });
    if (certItems.length > 0) {
        content.push({ text: 'CERTYFIKATY', style: 'atsSectionHeader' });
        content.push(...certItems);
        content.push({ text: '', margin: [0, 0, 0, 10] });
    }

    // ── DEFINICJA DOKUMENTU ───────────────────────────────────────────────
    const docDefinition = {
        pageSize: 'A4',
        pageMargins: [50, 45, 50, 55],
        content,
        footer: function(currentPage, pageCount) {
            if (currentPage !== pageCount) return null;
            const rodo = document.getElementById('rodoClause').value;
            if (!rodo) return null;
            return { text: rodo, style: 'atsRodo', margin: [50, 8, 50, 0] };
        },
        styles: {
            atsName:          { fontSize: 22, bold: true, color: '#0f172a', margin: [0, 0, 0, 4] },
            atsJobTitle:      { fontSize: 12, bold: true, color: '#2563eb', margin: [0, 0, 0, 6] },
            atsContact:       { fontSize: 9, color: '#475569', lineHeight: 1.4, margin: [0, 0, 0, 4] },
            atsSectionHeader: { fontSize: 11, bold: true, color: '#0f172a', margin: [0, 12, 0, 6],
                                decoration: 'underline', decorationColor: '#2563eb' },
            atsItemTitle:     { fontSize: 10.5, bold: true, color: '#1e293b', margin: [0, 0, 0, 3] },
            atsBody:          { fontSize: 10, color: '#334155', lineHeight: 1.45 },
            atsRodo:          { fontSize: 7, color: '#64748b', alignment: 'justify', lineHeight: 1.3 }
        },
        defaultStyle: { font: 'Roboto' }
    };

    pdfMake.createPdf(docDefinition).download(`${name.replace(/\s+/g, '_')}_CV_ATS.pdf`);
}

// --- ZAPIS I ODCZYT PROJEKTU DO PLIKU ---
function saveCV() {
    const data = {
        meta: { date: new Date().toISOString() },
        personal: {
            fullName: document.getElementById('fullName').value,
            jobTitle: document.getElementById('jobTitle').value,
            email: document.getElementById('email').value,
            phone: document.getElementById('phone').value,
            address: document.getElementById('address').value,
            summary: document.getElementById('summary').value,
            rodo: document.getElementById('rodoClause').value,
            linkedin: document.getElementById('linkedin').value,
            github: document.getElementById('github').value,
            website: document.getElementById('website').value,
        },
        skills: document.getElementById('skills').value,
        softSkills: document.getElementById('softSkills').value,
        photo: state.photoBase64,
        experience: getSectionData('experienceContainer', ['.exp-title', '.exp-company', '.exp-date', '.exp-desc', '.exp-link']),
        certificates: getSectionData('certificatesContainer', ['.cert-name', '.cert-issuer', '.cert-date', '.cert-link']),
        education: getSectionData('educationContainer', ['.edu-school', '.edu-city', '.edu-degree', '.edu-date']),
        languages: getSectionData('languagesContainer', ['.lang-name', '.lang-level']),
        websites: getSectionData('websitesContainer', ['.web-label', '.web-url'])
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CV_${data.personal.fullName.replace(/\s+/g, '_') || 'Projekt'}.json`;
    a.click();
}

function loadCV(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
        try {
            const data = JSON.parse(ev.target.result);
            if (data.personal) {
                setVal('fullName', data.personal.fullName);
                setVal('jobTitle', data.personal.jobTitle);
                setVal('email', data.personal.email);
                setVal('phone', data.personal.phone);
                setVal('address', data.personal.address);
                setVal('summary', data.personal.summary);
                setVal('rodoClause', data.personal.rodo);
                setVal('linkedin', data.personal.linkedin);
                setVal('github', data.personal.github);
                setVal('website', data.personal.website);
            }
            setVal('skills', data.skills);
            setVal('softSkills', data.softSkills);
            if (data.photo) {
                state.photoBase64 = data.photo;
                document.getElementById('photoPreview').src = data.photo;
                document.getElementById('btnRemovePhoto').style.display = 'inline-block';
            }
            ['experienceContainer', 'certificatesContainer', 'educationContainer', 'languagesContainer', 'websitesContainer'].forEach(id => document.getElementById(id).innerHTML = '');
            recreateSection(data.experience, addExperience, 'experienceContainer', ['.exp-title', '.exp-company', '.exp-date', '.exp-desc', '.exp-link']);
            recreateSection(data.certificates, addCertificate, 'certificatesContainer', ['.cert-name', '.cert-issuer', '.cert-date', '.cert-link']);
            recreateSection(data.education, addEducation, 'educationContainer', ['.edu-school', '.edu-city', '.edu-degree', '.edu-date']);
            recreateSection(data.languages, addLanguage, 'languagesContainer', ['.lang-name', '.lang-level']);
            recreateSection(data.websites, addWebsite, 'websitesContainer', ['.web-label', '.web-url']);
            generateCV();
        } catch (err) { alert('Błąd wczytywania pliku.'); }
    };
    reader.readAsText(file);
}

function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v || ''; }

function recreateSection(items, addFn, containerId, selectors) {
    if (!items || !Array.isArray(items)) return;
    items.forEach(data => {
        addFn();
        const newItem = document.getElementById(containerId).lastElementChild;
        selectors.forEach(sel => {
            const input = newItem.querySelector(sel);
            if (input) input.value = data[sel.replace('.', '')] || '';
        });
    });
}

function getSectionData(containerId, selectors) {
    const items = [];
    document.getElementById(containerId).querySelectorAll('.dynamic-item').forEach(div => {
        const item = {};
        selectors.forEach(sel => item[sel.replace('.', '')] = div.querySelector(sel).value);
        items.push(item);
    });
    return items;
}