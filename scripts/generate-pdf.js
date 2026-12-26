#!/usr/bin/env node
/** Dossier de présentation PDF (FR/EN/DE), généré à chaque build à partir de content.json. */
const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const root = path.join(__dirname, '..');
const content = JSON.parse(fs.readFileSync(path.join(root, 'content.json'), 'utf-8'));
const out = path.join(root, 'dossier');
fs.mkdirSync(out, { recursive: true });

const C = { cream: '#FAF8F5', charcoal: '#2B2B2B', gold: '#9C7A3C', soft: '#555555', line: '#E8E5E0' };
const font = (family, weight) => require.resolve(`@fontsource/${family}/files/${family}-latin-${weight}-normal.woff`);
const M = 56;
// Catégories saisies dans la mauvaise langue
const FIX = { fr: { 'Vergangene Konzerte': 'Concerts passés' }, de: { 'Concerts passés': 'Vergangene Konzerte' } };

for (const lang of ['fr', 'en', 'de']) {
  const d = key => (content[key] || {})[lang];
  const t = d('texts'), hero = d('hero'), about = d('about'), contact = d('contact');
  const doc = new PDFDocument({ size: 'A4', margin: M, info: { Title: `${hero.title} – ${hero.subtitle}`, Author: hero.title, Keywords: `${t.nav_subtitle}, ${hero.subtitle}` }, lang });
  doc.pipe(fs.createWriteStream(path.join(out, `lea-guery-odelin-${lang}.pdf`)));
  doc.registerFont('display', font('cormorant-garamond', 500));
  doc.registerFont('body', font('montserrat', 300));
  doc.registerFont('strong', font('montserrat', 500));
  const W = doc.page.width, H = doc.page.height, inner = W - 2 * M;
  const paint = () => { doc.rect(0, 0, W, H).fill(C.cream); doc.fillColor(C.charcoal); };
  doc.on('pageAdded', () => { paint(); doc.y = M; });
  const room = h => { if (doc.y + h > H - M) doc.addPage(); };
  const rule = y => doc.moveTo(W / 2 - 30, y).lineTo(W / 2 + 30, y).lineWidth(1).stroke(C.gold);
  const heading = text => {
    room(110); doc.y += 22;
    doc.font('display').fontSize(22).fillColor(C.charcoal).text(text, M, doc.y, { width: inner, align: 'center' });
    rule(doc.y + 6); doc.y += 22;
  };
  const para = (text, o = {}) => {
    if (!text) return;
    doc.font(o.font || 'body').fontSize(o.size || 9.5).fillColor(o.color || C.charcoal)
      .text(String(text).trim(), M, doc.y, { width: inner, lineGap: 3, align: o.align || 'left' });
  };

  // Couverture
  paint();
  doc.font('display').fontSize(36).fillColor(C.charcoal).text(hero.title, M, 62, { width: inner, align: 'center' });
  doc.font('body').fontSize(10).fillColor(C.gold).text(hero.subtitle.toUpperCase(), M, doc.y + 6, { width: inner, align: 'center', characterSpacing: 2 });
  rule(doc.y + 14);
  const img = path.join(root, about.portrait_image);
  if (fs.existsSync(img) && /\.(jpe?g|png)$/i.test(img)) doc.image(img, M + 50, 160, { fit: [inner - 100, 520], align: 'center', valign: 'center' });
  doc.font('display').fontSize(15).fillColor(C.soft).text(hero.description, M + 40, 705, { width: inner - 80, align: 'center' });

  doc.addPage();
  heading(about.title);
  para(about.biography_1); doc.y += 8; para(about.biography_2);

  heading(t.title_skills);
  for (const s of d('skills') || []) {
    room(70);
    para(s.institution, { font: 'strong' });
    para([s.title, s.period].filter(Boolean).join(' · '), { color: C.gold, size: 9 });
    para(s.description); doc.y += 10;
  }

  heading(t.title_services);
  for (const s of d('services') || []) {
    room(90);
    para(s.title, { font: 'strong' });
    para(s.audience, { color: C.gold, size: 9 });
    para(s.description); doc.y += 12;
  }

  heading(t.title_experiences);
  const groups = new Map();
  for (const e of d('experiences') || []) {
    const c = (FIX[lang] || {})[e.category] || e.category;
    if (!groups.has(c)) groups.set(c, []);
    groups.get(c).push(e);
  }
  for (const [category, list] of groups) {
    room(70); doc.y += 6;
    doc.font('display').fontSize(15).fillColor(C.gold).text(category, M, doc.y, { width: inner });
    doc.y += 4;
    for (const e of list) {
      room(40);
      para(e.title, { font: 'strong', size: 9 });
      para([e.period, e.description].filter(Boolean).join(' — '), { size: 8.5, color: C.soft });
      doc.y += 5;
    }
  }

  const quotes = d('testimonials') || [];
  if (quotes.length) {
    heading(t.title_testimonials);
    for (const q of quotes) {
      room(80);
      para(q.quote || q.text || q.content, {});
      para([q.author || q.name, q.role || q.position || q.organization].filter(Boolean).join(' · '), { color: C.gold, size: 9 });
      doc.y += 12;
    }
  }

  room(190);
  heading(contact.title);
  const link = (label, url) => {
    doc.font('body').fontSize(10).fillColor(C.charcoal).text(label, M, doc.y, { width: inner, align: 'center', link: url, lineGap: 5 });
  };
  link(contact.email, `mailto:${contact.email}`);
  if (contact.whatsapp) link(`WhatsApp ${contact.whatsapp}`, `https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`);
  link('lea-guery-odelin.at', 'https://lea-guery-odelin.at/');
  for (const s of contact.social_links || []) link(s.platform.charAt(0).toUpperCase() + s.platform.slice(1), s.url);
  doc.end();
}
console.log('dossier/*.pdf generated');
