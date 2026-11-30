const TTL_SECONDS = 900;
const PREFIX = 'pending';

function getStore(env){
    if (!env.PENDING) {
        const err = new Error('KV namespace PENDING belum terpasang.');
        err.code = 'CONFIG';
        throw err;
    }
    return env.PENDING;
}

export function newToken(){
    const bytes = crypto.getRandomValues(new Uint8Array(9));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_');
}

export async function savePending(env, token, data){
    await getStore(env).put(PREFIX + token, JSON.stringify(data), { expirationTtl: TTL_SECONDS });
}

export async function takePending(env, token){
    const store = getStore(env);
    const data = await store.get(PREFIX + token, 'json');
    if (data) await store.delete(PREFIX + token);
    return data;
}