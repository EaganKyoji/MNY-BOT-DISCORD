import { verifyKey } from 'discord-interactions';
import {
  InteractionType,
  pong,
  ephemeralMessage,
  jsonResponse,
} from './utils/response.js';
import { checkAccess } from './utils/auth.js';
import { handleHelp } from './commands/help.js';
import { handleStatus } from './commands/status.js';
import { handleAdd, handleCategoryButton } from './commands/add.js';

const COMMAND_HANDLERS = {
  help: handleHelp,
  status: handleStatus,
  add: handleAdd,
};

async function isValidSignature(body, signature, timestamp, publicKey) {
  try {
    return await verifyKey(body, signature, timestamp, publicKey);
  } catch {
    return false;
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'GET') {
      return new Response('MNY Bot aktif.');
    }
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    // 1. Validasi signature Discord (wajib dengan body mentah, sebelum di-parse).
    const signature = request.headers.get('X-Signature-Ed25519');
    const timestamp = request.headers.get('X-Signature-Timestamp');
    const body = await request.text();

    if (!signature || !timestamp || !env.DISCORD_PUBLIC_KEY) {
      return new Response('Bad request signature', { status: 401 });
    }
    const valid = await isValidSignature(body, signature, timestamp, env.DISCORD_PUBLIC_KEY);
    if (!valid) {
      return new Response('Invalid request signature', { status: 401 });
    }
    const ageSeconds = Math.abs(Date.now() / 1000 - Number(timestamp));
    if(!Number.isFinite(ageSeconds) || ageSeconds>300){
      return new Response('Stale request', { status: 401 });
    }

    // 2. Parse interaksi.
    let interaction;
    try {
      interaction = JSON.parse(body);
    } catch {
      return new Response('Invalid JSON', { status: 400 });
    }

    // 3. PING dari Discord (dipakai saat verifikasi endpoint).
    if (interaction.type === InteractionType.PING) {
      return pong();
    }

    // 4. Slash command.
    if (interaction.type === InteractionType.APPLICATION_COMMAND) {
      // Pembatasan akses: hanya user dan server yang diizinkan.
      const access = checkAccess(interaction, env);
      if (!access.allowed) {
        return ephemeralMessage(
          access.reason === 'CONFIG'
            ? 'Konfigurasi izin belum diatur di server.'
            : 'Kamu gaada izin buat pakai bot ini.',
        );
      }

      const handler = COMMAND_HANDLERS[interaction.data.name];
      if (!handler) {
        return ephemeralMessage('Command tidak dikenali.');
      }
      return await handler(interaction, env, ctx);
    }

    if(interaction.type === InteractionType.MESSAGE_COMPONENT){
      const access = checkAccess(interaction, env);
      if(!access.allowed){
        return ephemeralMessage('Kamu gaada izin buat pakai bot ini.')
      }
      return await handleCategoryButton(interaction, env, ctx);
    }

    return jsonResponse({ error: 'Unsupported interaction type' }, 400);
  },
};