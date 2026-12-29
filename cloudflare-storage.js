import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { app } from "./firebase-config.js";

// Cloudflare R2 Storage Service Utility
// Handles interactions with the Cloudflare Worker managing the R2 bucket.

export const CLOUDFLARE_WORKER_URL = 'https://zhukov-studio.dener4826.workers.dev';

// Send only keys which passed the ownership check. No implicit thumbnail
// expansion here: the thumbnail may still be referenced by a different set.
export async function deleteMediaKeys(keys) {
    const auth = getAuth(app);
    const user = auth.currentUser;
    if (!user || user.isAnonymous) throw Error('Admin sign-in required.');
    const token = await user.getIdToken();
    if (user !== auth.currentUser) throw Error('Account changed.');
    const res = await fetch(CLOUDFLARE_WORKER_URL, {
        method: 'DELETE', redirect: 'error', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ keys })
    });
    if (!res.ok) throw Error('Cloudflare deletion failed. HTTP ' + res.status);
    const result = await res.json();
    if (result.success !== true || result.deletedCount !== keys.length ||
        !Array.isArray(result.keys) || !keys.every(key => result.keys.includes(key)))
        throw Error('Cloudflare did not confirm all files.');
}
