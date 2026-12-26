#!/usr/bin/env node

/**
 * Generate static index.html from content.json.
 * Replaces the HTML between <!-- CMS:xxx --> ... <!-- /CMS:xxx --> markers
 * with markup rendered from the FR content (default locale, for SEO).
 * Also injects window.CMS_CONTENT (all locales) for client-side language switching.
 */

const fs = require('fs');
const path = require('path');

const CONTENT_FILE = path.join(__dirname, '../content.json');
const HTML_FILE = path.join(__dirname, '../index.html');

const content = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf-8'));
let html = fs.readFileSync(HTML_FILE, 'utf-8');

function escapeHtml(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function markdownToHtml(str) {
  if (!str) return '';
  return escapeHtml(str).trim().split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('\n');
}

function replaceBetween(source, marker, innerHtml) {
  const re = new RegExp(`(<!--\\s*CMS:${marker}\\s*-->)([\\s\\S]*?)(<!--\\s*/CMS:${marker}\\s*-->)`);
  if (!re.test(source)) {
    console.warn(`Warning: marker CMS:${marker} not found`);
    return source;
  }
  return source.replace(re, `$1\n${innerHtml}\n$3`);
}

const T = key => escapeHtml(((content.texts || {}).fr || {})[key] || '');

// HERO
function renderHero(data) {
  if (!data) return '';
  return `<div class="hero-image" data-parallax="0.5">
    <img src="${escapeHtml(data.image)}" alt="${escapeHtml(data.title)}, ${escapeHtml(data.subtitle)}" loading="eager">
</div>
<div class="hero-content">
    <h1 class="hero-title">${escapeHtml(data.title)}</h1>
    <p class="hero-subtitle">${escapeHtml(data.subtitle)}</p>
    <p class="hero-description">${escapeHtml(data.description)}</p>
</div>`;
}

// ABOUT
function renderAbout(data) {
  if (!data) return '';
  return `<h2>${escapeHtml(data.title)}</h2>
<div class="about-grid">
    <div class="about-image fade-in-up">
        <img src="${escapeHtml(data.portrait_image)}" alt="${escapeHtml(data.title)}">
    </div>
    <div class="about-text fade-in-up">
        <p>${escapeHtml(data.biography_1)}</p>
        <p>${escapeHtml(data.biography_2)}</p>
    </div>
</div>`;
}

// GALLERY (not i18n)
function renderGallery(items) {
  return items.map(item => `<div class="gallery-item fade-in-up">
    <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.alt)}" loading="lazy">
</div>`).join('\n');
}

// SKILLS
function renderSkills(items) {
  return items.map(item => `<div class="skill-card">
    <h3>${escapeHtml(item.title)}</h3>
    <p><strong>${escapeHtml(item.institution)}</strong></p>
    ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
    <p style="margin-top: 12px; font-size: 0.9rem; opacity: 0.7;">${escapeHtml(item.period)}</p>
    ${item.highlight_note ? `<p style="margin-top: 20px; font-size: 0.85rem; color: var(--brushed-gold); font-weight: 500;">${escapeHtml(item.highlight_note)}</p>` : ''}
</div>`).join('\n');
}

// EXPERIENCES (grouped by category)
function renderExperiences(items) {
  const categories = [];
  const byCategory = {};
  items.forEach(item => {
    if (!byCategory[item.category]) {
      byCategory[item.category] = [];
      categories.push(item.category);
    }
    byCategory[item.category].push(item);
  });

  return categories.map(category => `<div class="exp-category">
    <h3 class="exp-category-title">${escapeHtml(category)}</h3>
    <div class="exp-timeline">
        ${byCategory[category].map(item => `<div class="exp-item fade-in-up">
            <div class="exp-content">
                <h4>${escapeHtml(item.title)}</h4>
                ${item.institution ? `<p class="exp-institution">${escapeHtml(item.institution)}</p>` : ''}
                <p class="exp-period">${escapeHtml(item.period)}</p>
                <p class="exp-description">${escapeHtml(item.description)}</p>
                ${item.video_link ? `<p><a href="${escapeHtml(item.video_link)}" target="_blank">${T('video_link')}</a></p>` : ''}
            </div>
        </div>`).join('\n')}
    </div>
</div>`).join('\n');
}

// SERVICES
function renderServices(items) {
  return items.map(item => `<div class="service-card fade-in-up">
    <h3>${escapeHtml(item.title)}</h3>
    <p class="service-audience">${escapeHtml(item.audience)}</p>
    <p class="service-description">${escapeHtml(item.description)}</p>
    <a href="#contact" class="service-cta">${T('service_cta')}</a>
</div>`).join('\n');
}

// EVENTS
function renderEvents(items) {
  if (items.length === 0) {
    return `<p style="text-align: center; grid-column: 1/-1; color: #999;">${T('events_empty')}</p>`;
  }
  return items.map(item => `<div class="event-card">
    ${item.image ? `<div class="event-image"><img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}"></div>` : ''}
    <div class="event-content">
        <span class="event-date">${escapeHtml(item.date)}</span>
        <h3 class="event-title">${escapeHtml(item.title)}</h3>
        <p class="event-description">${escapeHtml(item.description)}</p>
        ${item.link ? `<a href="${escapeHtml(item.link)}" class="event-button">${T('event_link')}</a>` : ''}
    </div>
</div>`).join('\n');
}

// TESTIMONIALS
function renderTestimonials(items) {
  return items.map(item => `<div class="testimonial-card">
    <p class="testimonial-text">« ${escapeHtml(item.text)} »</p>
    <p class="testimonial-author">— ${escapeHtml(item.author)}${item.role ? `, ${escapeHtml(item.role)}` : ''}</p>
</div>`).join('\n');
}

// CONTACT
function renderContactHeader(data) {
  if (!data) return '';
  return `<h2>${escapeHtml(data.title)}</h2>
<p class="section-lead">${markdownToHtml(data.description)}</p>`;
}

const SOCIAL_ICONS = {
  instagram: '<rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>',
  facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  youtube: '<path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/>',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
};

function renderContactInfo(data) {
  if (!data) return '';
  const socialLinks = (data.social_links || []).map(link => `<a href="${escapeHtml(link.url)}" class="social-link" aria-label="${escapeHtml(link.platform)}" target="_blank">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${SOCIAL_ICONS[link.platform] || ''}</svg>
</a>`).join('\n');

  return `<div class="contact-info-item">
    <span class="contact-label">${T('contact_email_label')}</span>
    <a href="mailto:${escapeHtml(data.email)}" class="contact-value">${escapeHtml(data.email)}</a>
</div>
${data.whatsapp ? `<div class="contact-info-item">
    <span class="contact-label">${T('contact_whatsapp_label')}</span>
    <a href="https://wa.me/${escapeHtml(data.whatsapp.replace(/\D/g, ''))}" class="contact-value" target="_blank">${escapeHtml(data.whatsapp)}</a>
</div>` : ''}
<div class="contact-info-item">
    <span class="contact-label">${T('contact_social_label')}</span>
    <div class="social-links">
        ${socialLinks}
        ${data.whatsapp ? `<a href="https://wa.me/${escapeHtml(data.whatsapp.replace(/\D/g, ''))}" class="social-link" aria-label="WhatsApp" target="_blank" rel="noopener"><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></a>` : ''}
    </div>
</div>`;
}

// --- Apply replacements (default locale: fr) ---
html = replaceBetween(html, 'hero', renderHero(content.hero.fr));
html = replaceBetween(html, 'about', renderAbout(content.about.fr));
html = replaceBetween(html, 'gallery', renderGallery(content.gallery));
html = replaceBetween(html, 'skills', renderSkills(content.skills.fr));
html = replaceBetween(html, 'experiences', renderExperiences(content.experiences.fr));
html = replaceBetween(html, 'services', renderServices(content.services.fr));
html = replaceBetween(html, 'events', renderEvents(content.events.fr));
html = replaceBetween(html, 'testimonials', renderTestimonials(content.testimonials.fr));
html = replaceBetween(html, 'contact-header', renderContactHeader(content.contact.fr));
html = replaceBetween(html, 'contact-info', renderContactInfo(content.contact.fr));

// --- Pied de page + textes fixes ---
const fr = content.contact.fr || {};
const footerLinks = (fr.social_links || []).map(l => `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener" aria-label="${escapeHtml(l.platform)}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${SOCIAL_ICONS[l.platform] || ''}</svg></a>`);
if (fr.whatsapp) footerLinks.push(`<a href="https://wa.me/${escapeHtml(fr.whatsapp.replace(/\D/g, ''))}" target="_blank" rel="noopener" aria-label="WhatsApp"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></a>`);
html = replaceBetween(html, 'footer-social', footerLinks.join('\n'));
html = html.replace(/(<(\w+)\b[^<>]*\sdata-t="(\w+)"[^<>]*>)([^<]*)(<\/\2>)/g, (m, open, tag, key, old, close) => open + (T(key) || old) + close);

// --- Meta ---
const metaHtml = `<title>${escapeHtml(content.settings.site_title)}</title>
<meta name="description" content="${escapeHtml(content.settings.site_description)}">`;
html = replaceBetween(html, 'meta', metaHtml);

// SEO : adresse canonique, aperçu de partage, données structurées
const SITE = 'https://lea-guery-odelin.at';
const contactFr = content.contact.fr;
const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: content.hero.fr.title,
  jobTitle: ['Harpiste', 'Harpist', 'Harfenistin'],
  description: content.settings.site_description,
  url: `${SITE}/`,
  image: `${SITE}${content.about.fr.portrait_image}`,
  email: `mailto:${contactFr.email}`,
  workLocation: { '@type': 'City', name: 'Wien' },
  knowsLanguage: ['fr', 'en', 'de'],
  sameAs: (contactFr.social_links || []).map(l => l.url)
};
const attr = v => escapeHtml(v).replace(/"/g, '&quot;');
html = replaceBetween(html, 'seo', `<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}/">
<meta property="og:title" content="${attr(content.settings.site_title)}">
<meta property="og:description" content="${attr(content.settings.site_description)}">
<meta property="og:image" content="${attr(SITE + content.about.fr.portrait_image)}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`);

// --- Inject CMS_CONTENT for client-side language switching ---
const cmsContentScript = `<script>window.CMS_CONTENT = ${JSON.stringify(content)};</script>`;
html = replaceBetween(html, 'DATA', cmsContentScript);

fs.writeFileSync(HTML_FILE, html);
console.log('index.html generated from content.json');
