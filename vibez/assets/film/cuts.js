// The carousel cuts (assets/film/cuts/<id>.mp4, made by tools/make_cuts.py): each film's action, from its first
// clean frame to the rest before its morph into the next shot. Each plays from 0; durations in seconds.
export const CUTS = {"flight": 2.3, "stay": 1.2, "table": 2.033, "venues": 1.5, "favourites": 4.933, "friends": 3.567, "ticket": 4.067, "points": 2.267, "lightson": 2.933};
export const cutSrc = (assets, id) => `${assets}film/cuts/${id}.mp4`;
