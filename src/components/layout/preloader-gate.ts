// Plain (non-"use client") module so both the server layout and the client
// Preloader can import these values.
//
// The preloader shows on a visitor's first load of the session (any page), and
// again on a hard refresh of the home page — not on refreshes of other pages.
export const PRELOADER_SEEN_KEY = "vt_preloader_seen";

// Runs inline before first paint; flags <html> so CSS can hide the overlay.
export const PRELOADER_GATE_SCRIPT = `try{if(sessionStorage.getItem("${PRELOADER_SEEN_KEY}")&&location.pathname!=="/"){document.documentElement.setAttribute("data-skip-preloader","")}}catch(e){}`;
