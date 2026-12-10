// Runs the Telegram deal alerts (src/telegram-post.mjs). Used by the refresh workflow.
import { main } from '../src/telegram-post.mjs';
main().catch(e => { console.error(`Telegram post failed: ${e.message}`); process.exitCode = 1; });
