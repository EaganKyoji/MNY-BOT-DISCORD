import { ephemeralMessage } from "../utils/response";

export function handleHelp(){
    const text = [
        '**MNY Bot - Panduan**',
        '',
        '`/help` : menampilkan panduan ini.',
        '',
        'Command lain (`/add`, `/status`) sedang dalam pengembangan.',
    ].join('\n');

    return ephemeralMessage(text);
}