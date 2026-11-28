import { COMMAND_DEFINITIONS } from "../src/commands/definitions.js";

const { DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN, DISCORD_GUILD_ID } = process.env;

for(const [name, value] of Object.entries({
    DISCORD_APPLICATION_ID,
    DISCORD_BOT_TOKEN,
    DISCORD_GUILD_ID,
})){
    if(!value || value.startsWith('ISI')){
        console.error(`Variabel ${name} belum diisi di file .env`);
        process.exit(1);
    }
}

const url = `https://discord.com/api/v10/applications/${DISCORD_APPLICATION_ID}/guilds/${DISCORD_GUILD_ID}/commands`;

const res = await fetch(url, {
    method : 'PUT',
    headers : {
        Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
    },
    body : JSON.stringify(COMMAND_DEFINITIONS),
});

if(!res.ok){
    console.error(`Gagal mendaftarkan command (${res.status}):`, await res.text());
  process.exit(1);
}

const registered = await res.json();
console.log('Command terdaftar:', registered.map((c) => `/${c.name}`).join(', '));