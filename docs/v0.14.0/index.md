# 0.14.0

<!--{ "parent": "CHANGELOG", "order": 9986000 }-->

People you can hear: conversation lines spoken by the browser in a voice per speaker, or recorded and heard from the speaker's mouth, and NPCs that go about their business and stop to talk. System-bar tools and actions, system panels that open where they were left, and one layout and one drawing order for a headset's panels. Scenes keep running when a page moves them, and people wait for ground that is still being built.

### ⚠️ Breaking

The peer ranges are unchanged, but seven things change under existing code: xr-emulate's Chrome flags no longer turn certificate checks off; a character file fetches only from trusted sites; an unnamed animation is `animation0`; the terrain is solid; a `B3dChild` is disposed a microtask late, and not at all when put back where it was; a system panel with an `id` remembers where it was moved; the system bar is in front and pressed first, flat too. What to do about each: [Migration](/Migration/).

Size: barrel (min, packages external) 1907.3 KB raw / 665.3 KB gz, up 16.5 KB / 6.0 KB gz (+0.9%) on 0.13.4: voices and placed recordings, the bar's tools, the headset panel layout and the URL checks.

### Added

- `<tosi-b3d-conversation voice="on">` has the browser speak the other speaker's lines that have no `audio`, each speaker in a voice of their own (natural voices first, never the sound effects some systems list as voices). `voice` can also name voices to try first (`'Daniel, Google UK English Male'`). Speech starts after the page's first touch or key. The pure choice is `pickVoice` in `tosijs-3d/speech`.
- a conversation's recorded lines are heard from the speaker's mouth (`<tosi-b3d-conversation spatial>`, default `on`): off to one side as you turn, quieter as you step back, and in a headset from where the speaker stands. `spatial="off"` plays them straight, as a radio or a narrator. The player's own lines are never placed.
- `b3dNpc({ target: 'none' })` is someone who goes about their business (wanders, or stands) and never notices anyone. Before, `target` was ignored and every NPC went after the player.
- system-bar buttons that are not panels. `barTools({ tools, value, handleChange })` is a group of modal tools, one button each, the current one lit (flat and in a headset) and ticked in the system ring; `barAction({ icon, title, handleClick })` fires and stays unlit. Underneath, a `<tosi-b3d-panel>` with `whenPressed` is a button and `pressed` lights it.
- a system panel with an `id` that a person moved opens where it was left on the next visit too, flat and in a headset (each its own spot, kept in localStorage per page), until its button is held or `panel.home()`.
- `panel.home()` puts a system panel back where it first opened and opens it, as holding its button does. `barMenu({ panel })` names the panel a menu fronts, so holding the menu's button brings that panel home.
- `meshMenu`'s `tap`, `menu`, `handleSelect` (third argument) and a `title` function are told the mesh pressed, so one test-based `meshMenu` can serve many meshes.
- `<tosi-b3d>` dispatches `shown` when the scene first appears, and its `shown` property is true from then, so a page that kept a picture in its place knows when to let it go.
- `allowedUrl(url, origins)` (`tosijs-3d/allowed-url`) says where a URL goes the way the browser decides it, resolved against the page and compared by origin, and gives the address to fetch: the rule a character file's URLs and the test checklist's links go by.
- V is the view button on the keyboard (first or third person on foot, a vehicle's camera), as in GTA V.
- `volcano({ gullies, gullyDepth, gullyWidth, seed })` cuts ravines down a volcano's flanks, leaving ridges between them; without `gullies` it is the smooth cone it was. `volcano({ apron })` sets how far up from its foot the ground turns to rock (a fraction of the way to the rim, default 0.25); larger is a gentler change from the land around it.

### Changed

- `XR_EMULATOR_CHROME_ARGS` (`tosijs-3d/xr-emulate`) no longer turns certificate checks off for every site (0.13.4's did). A test against a dev server with a local certificate uses Playwright's `ignoreHTTPSErrors: true`, `mkcert -install`, or the new `XR_EMULATOR_LOCAL_CERT_ARGS` in a browser that opens only your own pages. `--use-angle=metal` is in the list on a Mac only, and `__xrTest.enter()` throws when the device could not be made (an unknown preset).
- a speaker with a mind of its own (an NPC) stops to talk and goes back to what it was doing when the talk ends, rather than walking off mid-line.
- in a headset, system panels are laid out by their `screenAnchor` pins in one rectangle that stands in for the canvas (the view ahead, under the bar, inside a margin), so an app's columns keep their arrangement, nothing overlaps that does not overlap on a screen, and a panel too tall for the room is drawn smaller rather than running out of view. A panel a person dragged keeps its spot; one moved into view on its own goes back to its layout next time.

### Fixed

- a character file fetches only from the page's own site, the asset base or `cdn.tosijs.net` (`characterOrigins()`): a body's URL, a picture in a material recipe, and an address inside a body's own glTF. Since 0.11.6 a body URL was fetched from any site, which tells that site who opened the file. Each URL is resolved as the browser resolves it and compared by origin, and the resolved address is what is fetched, so spellings like `/\host/x` cannot slip past. One from another site is skipped with a warning; `readCharacter(doc, { settings, slots, origins: [...] })` trusts more sites as well. `loadRigTriangles` and `loadSkinnedBody` take the same `origins` for the addresses inside a file; with it, a body given as a File, a `data:` or a `blob:` URL is read only as glTF, whose every address passes the check.
- where panels overlap, a press goes to the one drawn on top, flat and in a headset (in a headset the settings panel's close button, over an app's panels, went to the panel underneath). `topmostHit` (frame-panel) is the rule.
- in a headset, overlapping system panels draw in one order for both eyes (the last pressed in front) instead of z-chasing as the head moves, the system bar is always in front and pressed first (flat too), and a panel let go over the bar settles under it. `attachFramePanel`'s `stack: 'rank' | 'top'` does this for any panel.
- a scene moved in the page after it is up (a page that re-parents its content, as a site's hydration does) keeps running as it was, instead of every scene element being torn down and set up again, which left bipeds in T-pose, the camera elsewhere and the glass gamepad dead. A `B3dChild` stays set up when it is back in the same scene under the same parent; moved to another parent it is set up there.
- a biped on a terrain that is still building stands still where there is no ground yet, instead of falling through the world into the sea. `b3d.groundPending(x, z)` and `terrain.covers(x, z)` say where ground is still to come.
- a terrain whose tile pool is smaller than its view (phones and headsets) no longer holds the scene's first showing for the full 20 s: `busy` counts only tiles it will build, nearest first.
- a biped on `<tosi-b3d-terrain>` stands on it instead of falling through. The terrain is solid (`solid`, default `on`, as on the primitives).
- a biped removed and put back plays its animations (it stood in T-pose).
- a biped's chase camera starts where it belongs, and goes straight there when its body is put somewhere, instead of flying in from the world's origin after the scene is shown.
- a conversation's recorded lines (`audio`) all play on an iPhone, not only one started by a touch: they play through the page's audio, started inside the first touch or key, and are heard with the ringer on silent. They are fetched once the scene is showing, not while it loads.
- in a headset, a conversation's balloon stays upright, turned toward your head, instead of tilting with it.
- in a headset's own browser (Quest, Pico, Wolvic), the scene keyboard waits for a headset trigger's slow press flat as well as in a session, so a press types its letter instead of opening the letter's accents. `ui.headsetBrowser()` is the test.
- `holdMenu` works in a headset: the controllers are the pad (A/B right, X/Y left, grips as bumpers). A headset has no D-pad, so `setDpad` holds still wait there.
- in a headset a press on the sky is a press on the skybox, as it is flat, so a `meshMenu` that accepts the sky opens there.
- the scene's test checklist panel stays open beside the app (not exclusive), so a press on the scene is the scene's, and it opens to the right instead of in front of what is being tried.
- a scene nobody is looking at (paused in a hidden frame) no longer takes the focus from the page around it, which dropped a press held on another scene there.
- a composed icon (`rotateCcw`, `cornerUpLeft`, any rotated or mirrored name) on a system panel's bar button drew empty on the bar; it is drawn by name now.
- the sky shows no stars while the sun is up. They come out over twilight, after sunset and before sunrise (`starsShowing(timeOfDay)`, an hour and a half). In vacuum they still show at noon.
- trimming, looping or posing a long clip (a capture with thousands of keys) no longer stalls the page: `sampleChannel` finds its key by binary search. `trimClip`, `clipFrame` and `loopBlend` keep a clip's morph `weights` channels, `readGlbClips` names an unnamed animation `animation0` as Babylon does (it was `clip0`), and the builder's clip editing says why it cannot read a clip (a `.gltf`, a failed fetch, which it tries again next time) instead of throwing.
