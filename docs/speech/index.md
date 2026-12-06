# speech

Lines spoken by the browser (the Web Speech API), for a conversation whose
lines have no recordings: `<tosi-b3d-conversation voice="on">` speaks what the
other speaker says. Each speaker keeps one voice and pitch, picked from the
device's voices by their name, so the guide sounds the same every visit on one
device (voices differ between devices: a recording is the way to sound the
same everywhere).

A browser speaks only after the page has been touched or a key pressed;
`unlockSpeech()` waits for that and lets the first line through, and a line
before it is silent (its balloon still shows it).

A page can cast its speakers: `voice="Daniel, Google UK English Male"` tries
those voices first (Apple's, then Google's), and a name the device does not
have falls through to the pick.

`pickVoice(name, voices, lang, prefer)` is the pure choice: voices in the page's
language first (by its first part, `en` for `en-GB`), then the rest; among
those the most natural kind there is (`voiceRank`: a sound effect or a 1990s
robot voice only when there is nothing else); one per name, stable while the
list is the same.
