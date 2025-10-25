export function getOrCreateGuestId(): string {
const key = "inmo_guest_id";
let g = localStorage.getItem(key);
if (!g) {
g = crypto.randomUUID();
localStorage.setItem(key, g);
}
return g;
}