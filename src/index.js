import { verifyKey } from "discord-interactions";
import {
    InteractionType,
    pong,
    ephemeralMessage,
    jsonResponse,
} from './utils/response.js';
import { handleHelp } from "./commands/help.js";

const COMMAND_HANDLERS = {
    help :  handleHelp,
};

async function isValidSignature(body, signature, timestamp, publicKey){
    try{
        return await verifyKey(body, signature, timestamp, publicKey);
    } catch{
        return false;
    }
}

export default {
    async fetch(request, env, ctx){
        if(request.method === 'GET'){
            return new Response('MNY Bot aktif.');
        }

        if(request.method !== 'POST'){
            return new Response('Method Not Allowed', { status: 405 });
        }

        const signature = request.headers.get('X-Signature-Ed25519');
        const timestamp = request.headers.get('X-Signature-Timestamp');
        const body = await request.text();
        
        if (!signature || !timestamp || !env.DISCORD_PUBLIC_KEY) {
            return new Response('Bad request signature', { status: 401 });
        }

        const valid = await isValidSignature(body, signature, timestamp, env.DISCORD_PUBLIC_KEY)

        if(!valid) {
            return new Response('Invalid request signature', { status: 401 })
        }

        let interaction;
        try{
            interaction = JSON.parse(body);
        } catch {
            return new Response('Invalid JSON', { status: 400 });
        }

        if (interaction.type === InteractionType.PING) {
            return pong();
        }

        if (interaction.type === InteractionType.APPLICATION_COMMAND) {
            const handler = COMMAND_HANDLERS[interaction.data.name];
            if (!handler) {
                return ephemeralMessage('Command tidak dikenali.');
            }
            return await handler(interaction, env, ctx);
        
        }

        return jsonResponse({ error: 'Unsupported interaction type' }, 400);
    },
};

