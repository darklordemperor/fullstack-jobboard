import { loadThaiMessages } from "@/infrastructure/localization/jobSearchMessages";

// Thai pages wait for the translations in a browser. Tests start with them in place.
await loadThaiMessages();
