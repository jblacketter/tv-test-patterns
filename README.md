# TV test patterns

A 1970s television in a browser tab. Switch it on, clunk through the channels, and fiddle with the picture the way you did while waiting for Saturday morning cartoons.

Live at https://jblacketter.github.io/tv-test-patterns/

## Run it

```
python3 -m http.server 8765
```

Then open http://127.0.0.1:8765/. There is no build step and no dependency. The folder is plain static files, served by GitHub Pages from the root of `main`.

## Controls

| Control | What it does | Keys |
|---|---|---|
| POWER | Switches the set on and off | `P` |
| CHANNEL | Twelve click stops, 2 to 13 | Up, Down |
| SELECT | Picks which picture control ADJUST turns. Does not change the picture by itself | Left, Right |
| ADJUST | Turns the selected control, named under the knob. Center is normal | `[` `]` |
| NORMAL | Puts every picture control back to center | `N` |
| VOLUME | Speaker level. Knob clicks stay audible | `-` `=` |
| | Mute everything | `M` |
| FULL SCREEN | Hides everything but the cabinet (no antenna, handle, legs or pedestal) and fills the screen with it. The EXIT button in the top right corner, or `Esc`, brings the page back | `F` |

Press NORMAL to put every control back to center. Double-click ADJUST to center just that one. The keys do the same thing whichever knob has focus.

## Phones

Held upright on a phone, every set is restacked into one column: the screen on top, the controls in two rows under it, then the speaker. The knobs come out nearly twice the size they would be if the wide layout were simply shrunk. The space-age sphere keeps its round shape, so its controls stay small; turn the phone sideways or pick another set for bigger knobs. Full screen works in both orientations.

## Sets

"Pick a set" under the television swaps the cabinet. The picture, the sound and the controls are the same in every set, and the choice is remembered in the browser.

| Set | Era | Badge |
|---|---|---|
| Woodgrain table set (the original) | mid 70s | Saturday |
| Lowboy console | mid 60s | Homestead |
| Two-tone portable | early 60s | Skipper |
| Rounded-tube tabletop | early 60s | Halo |
| Danish modern | mid 60s | Fjord |
| Space-age sphere | late 60s | Orbit |
| Plastic cube | early 70s | Tangerine |
| Kitchen portable | mid 70s | Sunnyside |
| Mediterranean console | mid 70s | Castile |

The sets are period styles, not copies of particular models, and the badge names are made up.

<details>
<summary>Channel line-up</summary>

| Ch | Pattern | Source |
|---|---|---|
| 2 | RCA Indian Head (1939) | Public domain scan, Wikimedia Commons |
| 3, 6, 11 | No station (snow) | Generated |
| 4 | Color bars | Drawn in code |
| 5 | Crosshatch and dots | Drawn in code |
| 7 | K-SAT station card (made up) | Drawn in code |
| 8 | Gray steps, multiburst, ramp | Drawn in code |
| 9 | Indian Head from a distant station | Same scan, with snow and ghosting |
| 10 | Please stand by | Drawn in code |
| 12 | Sign-on card (made up) | Drawn in code |
| 13 | Linearity bullseye | Drawn in code |

</details>

<details>
<summary>How it is put together</summary>

- `js/patterns.js`: the channel list. Each pattern is drawn once into a 640x480 canvas. Add a channel by adding an entry.
- `js/main.js`: the knobs, the picture effects and the render loop. Vertical roll and horizontal tearing are done by redrawing the pattern two scan lines at a time with an offset. Brightness, contrast and tint are CSS filters on the screen canvas.
- `css/sets.css`: the cabinet skins. Each set is a block of rules under `.tv[data-set="..."]` over the same markup. The list of sets and their badge names is `SETS` in `js/main.js`.
- `js/sound.js`: every sound is synthesized with Web Audio. There are no audio files.
- `assets/indian-head.svg`: "RCA Indian Head Test Pattern.svg" from Wikimedia Commons, marked public domain there. The only change is an added `width` and `height` on the root element.

Copyrighted cards (BBC Test Card F and similar) are left out on purpose so the page can be hosted publicly.

</details>
