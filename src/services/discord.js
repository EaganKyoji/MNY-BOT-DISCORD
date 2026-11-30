import { NO_MENTIONS } from '../utils/response.js';

const DISCORD_API = 'https://discord.com/api/v10';


export async function editOriginalResponse(interaction, content, components) {
    const url = `${DISCORD_API}/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`;
    try{
        const res = await fetch(url, {
            method: 'PATCH', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                content, 
                allowed_mentions: NO_MENTIONS, 
                ...(components?{components} : {})
            }),
        });

        if(!res.ok){
            console.error(`Discord: gagal mengedit respons (HTTP ${res.status})`);
        }

        return res.ok;
    } catch{
        console.error('Discord: tidak dapat menghubungi API');
        return false;
    }
}


