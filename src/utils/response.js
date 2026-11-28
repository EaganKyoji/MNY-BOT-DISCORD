export const InteractionType = {
    PING : 1,
    APPLICATION_COMMAND : 2,
    MESSAGE_COMPONENT : 3,
    APPLICATION_COMMAND_AUTOCOMPLETE : 4,
    MODAL_SUBMIT : 5
};

export const ResponseType = {
    PONG : 1,
    CHANNEL_MESSAGE: 4,
    DEFERRED_CHANNEL_MESSAGE: 5,
    DEFERRED_UPDATE_MESSAGE: 6,
    UPDATE_MESSAGE: 7,
};

export const EPHEMERAL_FLAG = 64;

export function jsonResponse (body, status=200){
    return new Response(JSON.stringify(body), {
        status, 
        headers: { 'Content-Type': 'application/json' },
    });
}

export function pong(){
    return jsonResponse({type: ResponseType.PONG})
}

export function ephemeralMessage(content){
    return jsonResponse({
        type: ResponseType.CHANNEL_MESSAGE,
        data: {content, flags: EPHEMERAL_FLAG},
    });
}