import { NO_MENTIONS } from '../utils/response.js';

const DISCORD_API = 'https://discord.com/api/v10';

async function patchOriginal(interaction, payload){
    const URL = `${DISCORD_API}/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`;
    try{
        return await fetch(URL, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({...payload, allowed_mentions: NO_MENTIONS}),
        });
    } catch {
        console.error('Discord: tidak dapat menghubungi API');
        return null;
    }
}

async function logRejected(res){
    let detail = '';
    try{
        detail = (await res.text()).slice(0, 300);
    } catch {

    }
    console.error(`Discord: gagal mengedit respons (HTTP ${res.status}) ${detail}`);
}

export async function editOriginalResponse(interaction, content, components) {
    let res = await patchOriginal(interaction, components ? {content, components} : {content});

    if (res && !res.ok){
        await logRejected(res);
        if(components && components.length>0){
            res = await patchOriginal(interaction, {
                content: `${content}\n\n(Tombol tidak dapat ditampilkan. Jalankan /add lagi dan isi parameter category.)`,
                components: [],
            });
            if (res && !res.ok) await logRejected(res);
        }

    }
    return Boolean(res && res.ok);
}


