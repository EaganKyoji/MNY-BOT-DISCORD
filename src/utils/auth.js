const clean = (value) => (value == null ? '' : String(value).trim());

export function checkAccess(interaction, env){
    const allowedUser = clean(env.ALLOWED_USER_ID);
    const allowedGuild = clean(env.ALLOWED_GUILD_ID);

    if(!allowedUser || !allowedGuild){
        return { allowed: false, reason: 'CONFIG' };
    }

    const userId = clean(interaction.member?.user?.id ?? interaction.user?.id);
    const guildId = clean(interaction.guild_id);

    if (userId !== allowedUser || guildId !== allowedGuild) {
        return { allowed: false, reason: 'DENIED' };
    }

    return { allowed: true, reason: null };
}
