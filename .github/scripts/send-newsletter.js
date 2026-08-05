// @ts-check
'use strict';

/**
 * Lee las entradas nuevas detectadas por el workflow, extrae el frontmatter
 * y envía una campaña de newsletter via Mailjet por cada una.
 *
 * Secrets requeridos en el repositorio (Settings → Secrets → Actions):
 *   MAILJET_API_KEY
 *   MAILJET_API_SECRET
 *   MAILJET_LIST_ID     — ID entero de tu lista de contactos
 *   MAILJET_SENDER_EMAIL — email verificado en Mailjet
 *   MAILJET_SENDER_NAME  — nombre visible del remitente
 */

const fs    = require('fs');
const https = require('https');

const SITE = 'https://ivanalbizu.eu';

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Extrae campos simples del bloque frontmatter YAML (sin dependencias externas). */
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  const fm = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key   = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && value) fm[key] = value;
  }
  return fm;
}

/**
 * Realiza una petición HTTPS a la API de Mailjet v3.
 * @returns {Promise<{status: number, data: any}>}
 */
function mj(method, path, body) {
  return new Promise((resolve, reject) => {
    const auth    = Buffer.from(`${process.env.MJ_API_KEY}:${process.env.MJ_API_SECRET}`).toString('base64');
    const payload = body ? JSON.stringify(body) : '';

    const req = https.request(
      {
        hostname: 'api.mailjet.com',
        path: `/v3/REST/${path}`,
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${auth}`,
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try { resolve({ status: res.statusCode, data: JSON.parse(raw) }); }
          catch { resolve({ status: res.statusCode, data: raw }); }
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

// ── Email HTML ────────────────────────────────────────────────────────────────

function buildHtml(title, description, url) {
  return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f6f6f6;font-family:system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f6;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;overflow:hidden;max-width:600px;">
        <tr>
          <td style="background:#a20000;padding:24px 32px;">
            <p style="margin:0;color:#ffffff;font-size:13px;font-family:monospace;letter-spacing:.1em;">IVANALBIZU.EU</p>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <h1 style="margin:0 0 16px;font-size:22px;color:#1a1a1a;line-height:1.3;">${title}</h1>
            ${description ? `<p style="margin:0 0 24px;color:#444;font-size:15px;line-height:1.6;">${description}</p>` : ''}
            <a href="${url}" style="display:inline-block;padding:12px 28px;background:#a20000;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;font-size:14px;">Leer entrada →</a>
          </td>
        </tr>
        <tr>
          <td style="padding:16px 32px;border-top:1px solid #eee;">
            <p style="margin:0;color:#999;font-size:12px;line-height:1.5;">
              Recibes este email porque te suscribiste en ivanalbizu.eu.<br>
              <a href="[[UNSUB_LINK_ES]]" style="color:#999;">Darte de baja</a>
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function buildText(title, description, url) {
  return [
    title,
    '',
    ...(description ? [description, ''] : []),
    `Leer: ${url}`,
    '',
    `Darte de baja: [[UNSUB_LINK_ES]]`,
  ].join('\n');
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function sendForPost(file) {
  if (!fs.existsSync(file)) {
    console.warn(`Archivo no encontrado: ${file}`);
    return;
  }

  const content = fs.readFileSync(file, 'utf8');
  const fm      = parseFrontmatter(content);

  const title       = fm.title || 'Nueva entrada en el blog';
  const description = fm.description || '';
  const slug        = fm.slug || file.replace('src/content/blog/', '').replace(/\.mdx?$/, '');
  const url         = `${SITE}/blog/${slug}/`;

  console.log(`\nEnviando newsletter para: ${title}`);
  console.log(`URL: ${url}`);

  // 1. Crear borrador de campaña
  const draft = await mj('POST', 'campaigndraft', {
    Title:          `[Blog] ${title}`,
    Locale:         'es_ES',
    Subject:        `Nueva entrada: ${title}`,
    SenderEmail:    process.env.MJ_SENDER,
    Sender:         process.env.MJ_SENDER_NAME,
    ContactsListID: Number(process.env.MJ_LIST_ID),
  });

  if (draft.status !== 201) {
    console.error('Error al crear el borrador:', JSON.stringify(draft.data, null, 2));
    process.exit(1);
  }

  const draftId = draft.data.Data[0].ID;
  console.log(`Borrador creado (ID ${draftId})`);

  // 2. Añadir contenido HTML y texto plano
  const contentRes = await mj('POST', `campaigndraft/${draftId}/detailcontent`, {
    'Html-part':  buildHtml(title, description, url),
    'Text-part':  buildText(title, description, url),
  });

  if (contentRes.status !== 201) {
    console.error('Error al añadir contenido:', JSON.stringify(contentRes.data, null, 2));
    process.exit(1);
  }

  // 3. Enviar
  const sendRes = await mj('POST', `campaigndraft/${draftId}/send`, {});

  if (sendRes.status !== 201 && sendRes.status !== 200) {
    console.error('Error al enviar:', JSON.stringify(sendRes.data, null, 2));
    process.exit(1);
  }

  console.log(`Newsletter enviada correctamente.`);
}

async function main() {
  const files = (process.env.NEW_FILES || '')
    .trim()
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean);

  if (!files.length) {
    console.log('No se detectaron entradas nuevas.');
    return;
  }

  for (const file of files) {
    await sendForPost(file);
  }
}

main().catch((err) => {
  console.error('Error inesperado:', err);
  process.exit(1);
});
